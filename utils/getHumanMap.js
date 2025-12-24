/**
 * Returns a Map of human guild members
 * key   = userId
 * value = displayName
 */
async function getHumanMap(channel) {
    if (!channel?.guild) {
        throw new Error('Channel has no guild');
    }

    // Ensure full member list
    await channel.guild.members.fetch();

    const humans = new Map();

    channel.guild.members.cache
        .filter(member => !member.user.bot)
        .forEach(member => {
            humans.set(member.id, member.displayName);
        });

    return humans;
}

module.exports = { getHumanMap };
