import { z } from "zod";

export const createZoneSchema = z.object({
  name: z.string().trim().min(2).max(100),
  buildingCode: z.string().trim().min(2).max(20).toUpperCase(),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  deskLocation: z.string().trim().min(2).max(200),
});
