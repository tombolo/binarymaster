import { ObjectId } from "mongodb";
import { NextResponse } from "next/server";

import { requireAdmin } from "@/lib/auth/require-admin";
import { getDb } from "@/lib/db/mongodb";
import { maskPhone } from "@/lib/mpesa/logger";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  const admin = await requireAdmin();
  if (admin instanceof NextResponse) return admin;

  const { id } = await context.params;
  if (!ObjectId.isValid(id)) {
    return NextResponse.json({ error: "Invalid withdrawal id" }, { status: 400 });
  }

  const db = await getDb();
  const doc = await db.collection("withdrawal_requests").findOne({ _id: new ObjectId(id) });
  if (!doc) {
    return NextResponse.json({ error: "Withdrawal not found" }, { status: 404 });
  }

  const phone = typeof doc.mpesaPhone === "string" ? doc.mpesaPhone : null;

  return NextResponse.json({
    withdrawal: {
      id,
      status: doc.status ?? "pending",
      amountKes: doc.amountKes ?? null,
      amountUsd: doc.amount ?? null,
      phoneMasked: phone ? maskPhone(phone) : null,
      mpesaResultCode: doc.mpesaResultCode ?? null,
      mpesaResultDesc: doc.mpesaResultDesc ?? null,
      mpesaTransactionId: doc.mpesaTransactionId ?? null,
      mpesaConversationId: doc.mpesaConversationId ?? null,
      mpesaOriginatorConversationId: doc.mpesaOriginatorConversationId ?? null,
      processedAt: doc.processedAt ?? null,
      createdAt: doc.createdAt ?? null,
    },
  });
}
