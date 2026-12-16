import "next-auth";
import type { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface User {
    username: string;
    role: "ADMIN" | "EMPLOYEE";
    authVersion: number;
  }

  interface Session {
    user: {
      id: string;
      username: string;
      role: "ADMIN" | "EMPLOYEE";
      authVersion: number;
    } & NonNullable<DefaultSession["user"]>;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id: string;
    username: string;
    role: "ADMIN" | "EMPLOYEE";
    authVersion: number;
  }
}
