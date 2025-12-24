const { Client, GatewayIntentBits, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const { MessageFlags } = require('./node_modules/discord-api-types/v10');
const { getHumanMap } = require('./utils/getHumanMap');
const RaidStore = require('./Stores/RaidStore');

const raidStore = new RaidStore('./Data/raidData.json');

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.GuildMembers
    ]
});

const RAID_CHANNEL_ID = '1451679326637658235';
const RADAR_WEBHOOK_ID = '1451680410928152721';
const RAID_DURATION_MS = 30 * 60 * 1000; // 30 minutes
const RAID_COOLDOWN_MS = 5 * 60 * 1000;  // 5 minutes


let activeRaid = null;
let lastRaidAt = 0;

client.once('clientReady', () => {
    console.log(`Logged in as ${client.user.tag}`);
});


// 🚨 Trigger (replace with radar later)
client.on('messageCreate', async message => {
    // Ignore normal users & bots
    if (!message.webhookId) return;
    if (message.webhookId !== RADAR_WEBHOOK_ID) return;

    const now = Date.now();
    if (activeRaid || now - lastRaidAt < RAID_COOLDOWN_MS) {
        return message.reply('⚠️ Raid alert already active or on cooldown.');
    }

    lastRaidAt = now;

    const channel = await client.channels.fetch(RAID_CHANNEL_ID);

    const humans = await getHumanMap(channel);

    const buttons = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId('raid_coming')
            .setLabel('🟢 Coming')
            .setStyle(ButtonStyle.Success),
        new ButtonBuilder()
            .setCustomId('raid_not_coming')
            .setLabel('🔴 Not Coming')
            .setStyle(ButtonStyle.Danger)
    );

    const raidMsg = await channel.send({
        content: `🚨 **RAID ALERT** 🚨\n@everyone\n**Are you coming online?**`,
        components: [buttons]
    });

    const notAttendingList = [...humans.values()].join('\n') || 'None';

    const summaryMsg = await channel.send(`📋 **Raid Attendance**\n🟢 Coming: No one\n\n\n🔴 Not coming: ${notAttendingList}`);

    activeRaid = {
        createdAt: now,
        coming: new Map(),
        notComing: humans,
        raidMsg,
        summaryMsg
    };

    // ⏱️ Auto-close raid
    setTimeout(() => closeRaid(), RAID_DURATION_MS);
});


// 🎮 Button handling
client.on('interactionCreate', async interaction => {
    if (!interaction.isButton()) return;
    if (!activeRaid) return;

    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    const userId = interaction.user.id;
    const displayName = interaction.user.displayName;

    // Remove from both maps first
    activeRaid.coming.delete(userId);
    activeRaid.notComing.delete(userId);

    if (interaction.customId === 'raid_coming') {
        activeRaid.coming.set(userId, displayName);
        await interaction.editReply('🟢 You are marked as **COMING**');
    } else if (interaction.customId === 'raid_not_coming') {
        activeRaid.notComing.set(userId, displayName);
        await interaction.editReply('🔴 You are marked as **NOT coming**');
    }

    updateSummary();
});

async function updateSummary() {
    if (!activeRaid) return;

    const attendingList = [...activeRaid.coming.values()].join('\n') || 'None';
    const notAttendingList = [...activeRaid.notComing.values()].join('\n') || 'None';

    await activeRaid.summaryMsg.edit(
        `📋 **Raid Attendance**\n` +
        `🟢 Coming:\n${attendingList}\n\n` +
        `🔴 Not coming:\n${notAttendingList}`
    );
}

// 🔒 Close raid + disable buttons
async function closeRaid() {
    if (!activeRaid) return;

    const disabledButtons = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId('raid_coming')
            .setLabel('🟢 Coming')
            .setStyle(ButtonStyle.Success)
            .setDisabled(true),
        new ButtonBuilder()
            .setCustomId('raid_not_coming')
            .setLabel('🔴 Not Coming')
            .setStyle(ButtonStyle.Danger)
            .setDisabled(true)
    );

    await activeRaid.raidMsg.edit({ components: [disabledButtons] });


    await updateSummary();

    const attendingList = [...activeRaid.coming.values()].join(', ') || 'None';
    const notAttendingList = [...activeRaid.notComing.values()].join(', ') || 'None';

    raidStore.recordRaid(activeRaid);

    const channel = await client.channels.fetch(RAID_CHANNEL_ID);
    const raidClosureMsg = await channel.send({
        content: `**Raid Alert Attendance Response Window Closed**\n\n${attendingList} your courage has been noted.\n\n${notAttendingList} you should feel shame.\n\nRecords have been stored for future reference. Type !RaidRecords to show a full history breakdown.`
    });

    activeRaid = null;
}

client.on('messageCreate', async message => {
    if (message.content !== '!RaidRecords') return;

    const records = raidStore.getRecords();

    let reply = '**Raid Records:**\n\n';
    records.forEach((raid, index) => {
        reply += `**Raid #${index + 1} - ${new Date(raid.timestamp).toLocaleString()}**\n`;
        reply += `🟢 Coming: ${raid.coming.map(u => `${u.name}`).join(', ') || 'None'}\n`;
        reply += `🔴 Not Coming: ${raid.notComing.map(u => `${u.name}`).join(', ') || 'None'}\n\n`;
    });

    // Discord messages have a 2000 character limit
    if (reply.length > 1990) reply = reply.slice(0, 1990) + '...';

    message.channel.send(reply);
});

client.on('messageCreate', async message => {
    if (message.content !== '!RaidSummary') return;

    const summaries = raidStore.getSummaries();

    if (!summaries.length) {
        return message.channel.send('No raid data available.');
    }

    let reply = '**Raid Attendance Summary:**\n\n';

    summaries.forEach(p => {
        reply += `<@${p.userId}> — 🟢 ${p.attended} | 🔴 ${p.missed}\n`;
    });

    if (reply.length > 1990) reply = reply.slice(0, 1990) + '…';

    message.channel.send(reply);
});


client.login(process.env.DISCORD_TOKEN);