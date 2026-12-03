import { User } from "../../models/User";
import { hashPassword, comparePassword } from "../../utils/password";
import { signToken } from "../../utils/jwt";

export async function registerUser(input: { name: string; username: string; email: string; password: string }) {
  const existingEmail = await User.findOne({ email: input.email });
  if (existingEmail) { const e = new Error("Email already in use") as Error & { statusCode: number }; e.statusCode = 409; throw e; }
  const existingUsername = await User.findOne({ username: input.username });
  if (existingUsername) { const e = new Error("Username already taken") as Error & { statusCode: number }; e.statusCode = 409; throw e; }
  const password = await hashPassword(input.password);
  const user = await User.create({ name: input.name, username: input.username, email: input.email, password });
  const token = signToken({ sub: user._id.toString(), role: user.role });
  return { user, token };
}
export async function loginUser(email: string, password: string) {
  const user = await User.findOne({ email }).select("+password");
  if (!user) { const e = new Error("Invalid email or password") as Error & { statusCode: number }; e.statusCode = 401; throw e; }
  const ok = await comparePassword(password, user.password);
  if (!ok) { const e = new Error("Invalid email or password") as Error & { statusCode: number }; e.statusCode = 401; throw e; }
  const token = signToken({ sub: user._id.toString(), role: user.role });
  return { user, token };
}