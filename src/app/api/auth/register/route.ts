import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { syncUserToManagementSheet } from "@/lib/user-sheet-sync";

const RegisterSchema = z.object({
  name: z.string().optional(),
  contact: z.string().min(5, "Vui lòng nhập email hoặc số điện thoại"),
  password: z.string().min(8, "Mật khẩu tối thiểu 8 ký tự"),
});

function normalizeContact(contact: string) {
  const raw = contact.trim();

  if (raw.includes("@")) {
    const email = raw.toLowerCase();
    const emailValid = z.string().email().safeParse(email).success;

    return {
      type: "email" as const,
      email: emailValid ? email : null,
      phone: null,
    };
  }

  const phone = raw.replace(/[^\d+]/g, "");
  const phoneDigits = phone.replace(/\D/g, "");

  return {
    type: "phone" as const,
    email: null,
    phone: phoneDigits.length >= 8 ? phone : null,
  };
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = RegisterSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Dữ liệu đăng ký không hợp lệ",
          details: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const { name, contact, password } = parsed.data;
    const normalized = normalizeContact(contact);

    if (!normalized.email && !normalized.phone) {
      return NextResponse.json(
        { error: "Email hoặc số điện thoại không hợp lệ" },
        { status: 400 }
      );
    }

    const exists = normalized.email
      ? await prisma.user.findUnique({
          where: { email: normalized.email },
        })
      : await prisma.user.findUnique({
          where: { phone: normalized.phone! },
        });

    if (exists) {
      return NextResponse.json(
        {
          error:
            normalized.type === "email"
              ? "Email đã được đăng ký"
              : "Số điện thoại đã được đăng ký",
        },
        { status: 409 }
      );
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const user = await prisma.user.create({
      data: {
        name: name?.trim() || null,
        email: normalized.email,
        phone: normalized.phone,
        passwordHash,
        profile: {
          create: {
            companyName: "",
          },
        },
      },
      select: {
        id: true,
        email: true,
        phone: true,
        name: true,
      },
    });

    await prisma.activityLog.create({
      data: {
        userId: user.id,
        action: "register",
        objectType: "user",
        objectId: user.id,
      },
    });

    syncUserToManagementSheet({
      userId: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      provider: "credentials",
      accountType: "trial",
    }).catch((err) => console.error("[register] Sheet sync error:", err));

    return NextResponse.json({ user }, { status: 201 });
  } catch (error) {
    console.error("REGISTER_ERROR", error);

    return NextResponse.json(
      { error: "Không thể đăng ký tài khoản" },
      { status: 500 }
    );
  }
}