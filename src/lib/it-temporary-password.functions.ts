import { createServerFn } from "@tanstack/react-start";
import { createHash } from "node:crypto";
import { requireMysqlAuth } from "@/integrations/mysql/auth-middleware";
import { withTransaction } from "./mysql.server";
import { hashPassword, verifyPassword, makeToken, validateStrongPassword } from "./security.server";
import { sendMail } from "./mailer.server";
import { itRecipients } from "./password-notification-outbox.server";

const digest = (s:string) => createHash("sha256").update(s).digest("hex");
export const issueTemporaryPassword = createServerFn({method:"POST"}).middleware([requireMysqlAuth])
.validator((d:{user_id:string;reason:string;current_password:string})=>d)
.handler(async({data,context})=>{
 if(!context.roles.includes("it") || context.userId===data.user_id) throw new Error("Independent IT authorization required");
 const reason=String(data.reason||"").trim();
 if(reason.length<5||reason.length>1000) throw new Error("Enter a reason of 5–1000 characters");
 if(!process.env.RESEND_API_KEY) throw new Error("Email delivery is not configured");
 const recipients=itRecipients();
 const temporary="Nova!"+makeToken(16)+"A9";
 let email="";
 let stage="authorization";
 try {
 await withTransaction(async conn=>{
 const [actors]:any=await conn.execute("SELECT password_hash FROM users WHERE id=? AND active=1",[context.userId]);
 if(!actors[0]||!verifyPassword(String(data.current_password||""),actors[0].password_hash)) throw new Error("IT password verification failed");
 const [targets]:any=await conn.execute("SELECT id,email FROM users WHERE id=? AND active=1 AND email_verified_at IS NOT NULL FOR UPDATE",[data.user_id]);
 if(!targets[0]) throw new Error("Active user with verified email required");
 email=targets[0].email;
 stage="credential database write";
 await conn.execute("INSERT INTO it_temporary_passwords(user_id,credential_hash,expires_at,issued_by) VALUES(?,?,DATE_ADD(UTC_TIMESTAMP(),INTERVAL 30 MINUTE),?) ON DUPLICATE KEY UPDATE credential_hash=VALUES(credential_hash),expires_at=VALUES(expires_at),issued_by=VALUES(issued_by),created_at=UTC_TIMESTAMP(),consumed_at=NULL,completion_hash=NULL,completion_expires_at=NULL",[data.user_id,hashPassword(temporary),context.userId]);
 stage="account update";
 await conn.execute("UPDATE users SET password_hash=?,must_change_password=1 WHERE id=?",[hashPassword(makeToken(32)),data.user_id]);
 stage="session revocation";
 await conn.execute("UPDATE auth_sessions SET revoked_at=UTC_TIMESTAMP() WHERE user_id=? AND revoked_at IS NULL",[data.user_id]);
 stage="audit write";
 await conn.execute("INSERT INTO audit_logs(actor_user_id,action,entity_type,entity_id,new_values) VALUES(?,'IT_TEMP_PASSWORD_ISSUED','password_security',?,?)",[context.userId,data.user_id,JSON.stringify({reason})]);
 stage="email delivery";
 const result=await sendMail(email,"NOVAWORKS temporary password",`<p>Your IT administrator has reset your password.</p><p>Temporary password: <b>${temporary}</b></p><p>Sign in at <a href="https://novaworks.rw/auth">NOVAWORKS</a> within 30 minutes and create a new password. This credential can be used only once.</p>`);
 if(!result?.id||result.id==="dev-mail-disabled") throw new Error("Email delivery failed");
 stage="transaction commit";
 });
 } catch(e) {
 const code=(e as {code?:string})?.code;
 console.error("[IT temporary reset failed]",{stage,code:typeof code==="string"&&/^[A-Z0-9_]+$/.test(code)?code:"unknown"});
 if(email) { try { await sendMail(recipients,"NOVAWORKS assisted reset failed","<p>An assisted reset could not be completed. Check the IT dashboard and retry if necessary.</p>"); } catch {} }
 throw new Error(email?`Reset failed at ${stage}. Contact IT or check server logs before retrying.`:(e instanceof Error?e.message:"Reset failed"));
 }
 return {ok:true};
});

export const completeTemporaryPassword = createServerFn({method:"POST"})
.validator((d:{token:string;password:string;confirm_password:string})=>d)
.handler(async({data})=>{
 if(!/^[a-f0-9]{64}$/.test(data.token||"")||data.password!==data.confirm_password||typeof data.password!=="string"||data.password.length>128) throw new Error("Invalid recovery session or passwords do not match");
 await withTransaction(async conn=>{
 const [found]:any=await conn.execute("SELECT user_id FROM it_temporary_passwords WHERE completion_hash=? AND completion_expires_at>UTC_TIMESTAMP()",[digest(data.token)]);
 if(!found[0]) throw new Error("Recovery session expired; contact IT");
 const id=found[0].user_id;
 const [users]:any=await conn.execute("SELECT full_name,email,active,must_change_password FROM users WHERE id=? FOR UPDATE",[id]);
 const [tokens]:any=await conn.execute("SELECT user_id,credential_hash FROM it_temporary_passwords WHERE user_id=? AND completion_hash=? AND completion_expires_at>UTC_TIMESTAMP() AND consumed_at IS NOT NULL FOR UPDATE",[id,digest(data.token)]);
 const u=users[0];
 if(!tokens[0]||!u?.active||!u.must_change_password) throw new Error("Recovery session expired; contact IT");
 if(verifyPassword(data.password,tokens[0].credential_hash)) throw new Error("Choose a password different from the temporary password");
 if(!validateStrongPassword(data.password,u.full_name,u.email)) throw new Error("Password does not meet security requirements");
 await conn.execute("UPDATE users SET password_hash=?,must_change_password=0 WHERE id=?",[hashPassword(data.password),id]);
 await conn.execute("DELETE FROM it_temporary_passwords WHERE user_id=?",[id]);
 await conn.execute("UPDATE auth_sessions SET revoked_at=UTC_TIMESTAMP() WHERE user_id=? AND revoked_at IS NULL",[id]);
 await conn.execute("INSERT INTO audit_logs(actor_user_id,action,entity_type,entity_id,new_values) VALUES(?,'IT_TEMP_PASSWORD_COMPLETED','password_security',?,?)",[id,id,JSON.stringify({completed:true})]);
 });
 return {ok:true};
});
