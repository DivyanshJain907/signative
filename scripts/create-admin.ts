import { loadEnvConfig } from "@next/env";
import { hash } from "bcryptjs";
import { connectToDatabase } from "../src/lib/db";
import { usernameSchema, passwordSchema } from "../src/lib/validation";
import { User } from "../src/models/User";

async function createInitialAdmin() {
  loadEnvConfig(process.cwd());
  const username = usernameSchema.parse(process.env.ADMIN_USERNAME);
  const name = process.env.ADMIN_NAME?.trim();
  const password = passwordSchema.parse(process.env.ADMIN_PASSWORD);

  if (!name || name.length < 2 || name.length > 100) {
    throw new Error("ADMIN_NAME must contain between 2 and 100 characters.");
  }

  await connectToDatabase();
  if (await User.exists({ role: "ADMIN" })) {
    throw new Error("An admin account already exists; refusing to create another bootstrap account.");
  }
  if (await User.exists({ username })) {
    throw new Error("That username already exists; choose a different ADMIN_USERNAME.");
  }

  const passwordHash = await hash(password, 12);
  await User.create({
    name,
    username,
    passwordHash,
    role: "ADMIN",
    active: true,
  });
  console.info(`Initial admin account created for username "${username}".`);
}

createInitialAdmin()
  .catch((error: unknown) => {
    console.error("Could not create initial admin:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    const mongoose = await import("mongoose");
    await mongoose.default.disconnect();
  });
