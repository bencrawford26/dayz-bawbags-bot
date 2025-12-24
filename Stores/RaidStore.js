// stores/RaidStore.js
const fs = require('fs');
const path = require('path');
const RaidRecord = require('../Models/RaidRecord');

class RaidStore {
    constructor(filePath) {
        this.filePath = filePath;
        this.data = {
            playerSummaries: [],
            records: []
        };

        this.load();
    }

    load() {
        try {
            this.data = JSON.parse(fs.readFileSync(this.filePath, 'utf8'));
        } catch {
            this.save();
        }
    }

    save() {
        fs.writeFileSync(this.filePath, JSON.stringify(this.data, null, 2));
    }

    getOrCreateSummary(userId) {
        let summary = this.data.playerSummaries
            .find(p => p.userId === userId);

        if (!summary) {
            summary = { userId, attended: 0, missed: 0 };
            this.data.playerSummaries.push(summary);
        }

        return summary;
    }

    recordRaid(activeRaid) {
        const record = RaidRecord.fromActiveRaid(activeRaid);

        // Increment attendance
        for (const player of record.coming) {
            this.getOrCreateSummary(player.id).attended++;
        }

        for (const player of record.notComing) {
            this.getOrCreateSummary(player.id).missed++;
        }

        this.data.records.push(record);
        this.save();
    }

    getSummaries() {
        return this.data.playerSummaries;
    }

    getRecords() {
        return this.data.records;
    }
}

module.exports = RaidStore;
