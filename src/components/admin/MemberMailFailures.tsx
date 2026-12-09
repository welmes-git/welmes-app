import {useAdminLanguage} from '../../context/AdminLanguageContext';
import { useState, useEffect } from "react";
import * as db from "../../lib/db";
import { useStore } from "../../store/useStore";
interface Failure {
  id: string;
  event: string;
  audience: string;
  attempts: number;
  last_error: string | null;
  member_id: string;
  members?: { company_name: string } | {company_name:string}[];
}
export default function MemberMailFailures() {
 const {a} = useAdminLanguage();

  const [rows, setRows] = useState<Failure[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const showToast = useStore((s) => s.showToast);
  const members = useStore((s) => s.members);
  const refresh = async () => {
    const { data, error } = await db.fetchMemberMailFailures();
    setLoading(false);
    if (error) {
      setError(error.message);
      return;
    }
    setError("");
    setRows((data ?? []) as Failure[]);
  };
  useEffect(() => {
    const timer = window.setTimeout(() => void refresh(), 0);
    return () => window.clearTimeout(timer);
  }, []);
  return (
    <div className="mb-4 rounded border bg-white p-4 text-sm">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold">{a("신청 메일 발송 실패 (")}{loading ? a("조회 중") : error ? "—" : rows.length}
          )
        </h3>
        <button onClick={() => void refresh()} className="underline">{a("새로고침")}</button>
      </div>
      {error && (
        <p role="alert" className="mt-2 text-red-700">
          {a(error)}
        </p>
      )}
      {rows.map((row) => (
        <div
          key={row.id}
          className="mt-3 flex items-start justify-between gap-3 border-t pt-3"
        >
          <div>
            <p className="font-medium">
              {(Array.isArray(row.members)?row.members[0]?.company_name:row.members?.company_name) ||
                members.find((member) => member.id === row.member_id)
                  ?.companyName ||
                row.member_id}
            </p>
            <p>
              {row.event} · {row.audience}{a("· attempts:")}{row.attempts}
            </p>
            <p className="break-all text-xs text-ink-500">{row.last_error}</p>
          </div>
          <button
            disabled={busy !== null}
            className="shrink-0 underline"
            onClick={async () => {
              setBusy(row.id);
              try {
                const { error } = await db.supabase.rpc("retry_member_mail", {
                  p_id: row.id,
                });
                if (error) showToast(error.message, "error");
                else {
                  showToast(a("Email scheduled for retry"), "success");
                  await refresh();
                }
              } finally {
                setBusy(null);
              }
            }}
          >{a("재발송 예약")}</button>
        </div>
      ))}
    </div>
  );
}
