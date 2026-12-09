import { Controller, Get } from "@nestjs/common";
import { DatabaseService } from "../database/db.service.js";

@Controller("health")
export class HealthController {
  constructor(private readonly database: DatabaseService) {}

  @Get()
  async checkHealth() {
    const check = await this.database.orm.public.SystemCheck.first();

    return {
      status: "ok",
      service: "riverpen-tutorials-api",
      database: "connected",
      data: check,
      timestamp: new Date().toISOString()
    };
  }
}
