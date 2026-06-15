import { PrismaAdapter } from "@next-auth/prisma-adapter";
import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import GoogleProvider from "next-auth/providers/google";
import FacebookProvider from "next-auth/providers/facebook";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { syncUserToManagementSheet } from "@/lib/user-sheet-sync";

function normalizeLoginId(value: string) {
  const raw = value.trim();

  if (raw.includes("@")) {
    return {
      type: "email" as const,
      value: raw.toLowerCase(),
    };
  }

  return {
    type: "phone" as const,
    value: raw.replace(/[^\d+]/g, ""),
  };
}

export const authOptions: NextAuthOptions = {
  adapter: PrismaAdapter(prisma),
  session: { strategy: "jwt" },

  pages: {
    signIn: "/login",
  },

  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID || "",
      clientSecret: process.env.GOOGLE_CLIENT_SECRET || "",
    }),

    FacebookProvider({
      clientId: process.env.FACEBOOK_CLIENT_ID || "",
      clientSecret: process.env.FACEBOOK_CLIENT_SECRET || "",
    }),

    CredentialsProvider({
      name: "Email/Số điện thoại và mật khẩu",
      credentials: {
        identifier: {
          label: "Email hoặc số điện thoại",
          type: "text",
          placeholder: "email@example.com hoặc 0900000000",
        },
        password: {
          label: "Mật khẩu",
          type: "password",
        },
      },

      async authorize(credentials) {
        const identifier = credentials?.identifier || "";
        const password = credentials?.password || "";

        if (!identifier || !password) return null;

        const normalized = normalizeLoginId(identifier);

        const user =
          normalized.type === "email"
            ? await prisma.user.findUnique({
                where: { email: normalized.value },
              })
            : await prisma.user.findUnique({
                where: { phone: normalized.value },
              });

        if (!user?.passwordHash) return null;

        const ok = await bcrypt.compare(password, user.passwordHash);
        if (!ok) return null;

        await prisma.user.update({
          where: { id: user.id },
          data: { lastLoginAt: new Date() },
        });

        return {
          id: user.id,
          name: user.name,
          email: user.email,
          image: user.image,
        };
      },
    }),
  ],

  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user && token.id) {
        session.user.id = token.id as string;
      }
      return session;
    },
  },

  events: {
    async createUser({ user }) {
      const account = await prisma.account.findFirst({ where: { userId: user.id } });
      const provider = account?.provider || "credentials";

      syncUserToManagementSheet({
        userId: user.id,
        name: user.name,
        email: user.email,
        provider,
        accountType: "trial",
      }).catch((err) => console.error("[oauth-sync] Sheet sync error:", err));
    },
  },
};

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      name?: string | null;
      email?: string | null;
      image?: string | null;
    };
  }
}