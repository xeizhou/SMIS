import { z } from "zod";

// We'll handle i18n in the form error display, not in the schema
// This keeps the schema simple and allows for runtime language switching
export const eventSchema = z.object({
  user: z.string(),
  title: z.string().min(1, "titleRequired"),
  description: z.string().min(1, "descriptionRequired"),
  startDate: z.date({ error: "startDateRequired" }),
  startTime: z.object({ hour: z.number(), minute: z.number() }, { error: "startTimeRequired" }),
  endDate: z.date({ error: "endDateRequired" }),
  endTime: z.object({ hour: z.number(), minute: z.number() }, { error: "endTimeRequired" }),
  color: z.enum(["blue", "green", "red", "yellow", "purple", "orange", "gray"], { error: "colorRequired" }),
});

export type TEventFormData = z.infer<typeof eventSchema>;
