import z from "zod";

export const userValidationSchema = z.object({
  name: z.string().trim().min(1),
  email: z.email(),
  password: z.string().min(8).max(250),
  role: z.enum(["manager", "staff"]),
});

export type User = z.infer<typeof userValidationSchema>;  //create a class by z.infer

export type SafeUser = Omit<User, "password"> & {id:string}
