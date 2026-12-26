import { GevsekPlanSema, type Plan } from "@/lib/plan-schema";

/** What a reload does to a plan: to JSON, and back through the same schema. */
export const kaydiOku = (plan: Plan): Plan =>
  GevsekPlanSema.parse(JSON.parse(JSON.stringify(plan))) as Plan;
