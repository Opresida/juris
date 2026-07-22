import { drizzle } from "drizzle-orm/neon-http";
import { neon } from "@neondatabase/serverless";
import "dotenv/config";
import * as schema from "../shared/schema";

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL não definida no .env — servidor não pode iniciar sem ela");
}

const sql = neon(process.env.DATABASE_URL);
export const db = drizzle(sql, { schema });
