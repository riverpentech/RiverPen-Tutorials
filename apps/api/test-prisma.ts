import { db, pool } from "./src/prisma/db";

async function main() {
  console.log("Testing Neon connection...");

  const created = await db.orm.public.SystemCheck.create({
    message: "RiverPen LMS database connection successful",
  });

  console.log("Created record:", created);

  const records = await db.orm.public.SystemCheck.all();

  console.log("Retrieved records:", records);

  console.log("Database connection successful!");
}

main()
  .catch((error) => {
    console.error("Database test failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db.close();
    await pool.end();
  });