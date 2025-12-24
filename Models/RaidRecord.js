// models/RaidRecord.js
class RaidRecord {
    constructor({ timestamp = new Date(), coming = [], notComing = [] }) {
        this.timestamp = timestamp instanceof Date
            ? timestamp.toISOString()
            : timestamp;

        this.coming = coming;         // [{ id, name }]
        this.notComing = notComing;   // [{ id, name }]
    }

    static fromActiveRaid(activeRaid) {
        return new RaidRecord({
            coming: [...activeRaid.coming.entries()]
                .map(([id, name]) => ({ id, name })),
            notComing: [...activeRaid.notComing.entries()]
                .map(([id, name]) => ({ id, name }))
        });
    }
}

module.exports = RaidRecord;