import { NextResponse } from "next/server";

// Legacy insecure endpoint removed. Customer portal now requires authenticated portal session.
export async function POST() {
  return NextResponse.json(
    { error: "This endpoint is no longer available. Please sign in to the customer portal." },
    { status: 410 }
  );
}
