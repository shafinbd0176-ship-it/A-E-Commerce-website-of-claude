import { NextRequest } from "next/server";
import { authRoute } from "@/lib/bff";
export const POST = (req: NextRequest) => authRoute(req, "auth/register");
