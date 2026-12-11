
exports.up = (pgm) => {
    pgm.createTable(
        { schema: "public", name: "links" },
        {
            id: {
                type: "bigserial",
                primaryKey: true
            },
            original_url: {
                type: "text",
                notNull: true
            },
            short_code: {
                type: "varchar(8)",
                notNull: true,
                unique: true
            },
            created_at: {
                type: "timestamptz",
                notNull: true,
                default: pgm.func("now()")
            }
        }
    );
};

exports.down = (pgm) => {
    pgm.dropTable({
        schema: "public",
        name: "links"
    });
};
