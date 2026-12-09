import { createFileRoute } from "@tanstack/react-router";
import type { RowDataPacket } from "mysql2/promise";
import { createHash } from "node:crypto";
import { makeToken } from "@/lib/security.server";
import { withTransaction, queryRows } from "@/lib/mysql.server";
import { createSession } from "@/lib/auth.server";
import { verifyPassword } from "@/lib/security.server";

export const Route = createFileRoute("/api/auth/login")({ server: { handlers: {
  POST: async ({ request }) => {
    const body = await request.json() as any;
    const email = String(body.email || "").trim().toLowerCase();
    const rows = await queryRows<(RowDataPacket & any)[]>(`SELECT * FROM users WHERE LOWER(email)=? OR LOWER(business_email)=? OR LOWER(secondary_email)=? LIMIT 1`, [email,email,email]);
    const user = rows[0];
    if (user?.active && user.must_change_password) {
      const recovery = await withTransaction(async conn => {
        const [locked]:any=await conn.execute("SELECT active,must_change_password,email_verified_at FROM users WHERE id=? FOR UPDATE",[user.id]);
        if(!locked[0]?.active||!locked[0]?.must_change_password||!locked[0]?.email_verified_at) return null;
        const [entries]:any=await conn.execute("SELECT credential_hash FROM it_temporary_passwords WHERE user_id=? AND consumed_at IS NULL AND expires_at>UTC_TIMESTAMP() FOR UPDATE",[user.id]);
        if(!entries[0]||!verifyPassword(String(body.password||""),entries[0].credential_hash)) return null;
        const token=makeToken(32);
        await conn.execute("UPDATE it_temporary_passwords SET consumed_at=UTC_TIMESTAMP(),completion_hash=?,completion_expires_at=DATE_ADD(UTC_TIMESTAMP(),INTERVAL 15 MINUTE) WHERE user_id=?",[createHash("sha256").update(token).digest("hex"),user.id]);
        return token;
      });
      if(recovery) return Response.json({recovery_token:recovery},{headers:{"Cache-Control":"no-store"}});
      return Response.json({error:"Invalid or expired temporary password. Contact IT."},{status:401,headers:{"Cache-Control":"no-store"}});
    }
    if (!user || !user.active || !verifyPassword(String(body.password || ""), user.password_hash)) return Response.json({ error: "Invalid email or password" }, { status: 401, headers: { "Cache-Control": "no-store" } });
    if (!user.email_verified_at) return Response.json({ error: "EMAIL_NOT_VERIFIED", email: user.email }, { status: 403, headers: { "Cache-Control": "no-store" } });
    const token = await createSession(user.id, !!body.remember);
    return Response.json({ token }, { headers: { "Cache-Control": "no-store", "Pragma": "no-cache" } });
  }
}}});
