import "dotenv/config";

import postgres from "@prisma/orm-postgres/runtime";
import { contractFromJson } from "@prisma/orm-postgres/static";
import { Pool } from "pg";

import type { Contract } from "./contract.d.js";
import contractJson from "./contract.json" with { type: "json" };

export const contract = contractFromJson<Contract>(contractJson);

export const pool = new Pool({
  connectionString: process.env["DATABASE_URL"]!,
  max: 3,                        // cap connections per instance
  connectionTimeoutMillis: 20_000,
  idleTimeoutMillis: 30_000,
});

export const db = postgres({ contract, pg: pool });
