"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Heart, Lock } from "lucide-react";

export default function LoginPage() {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    const res = await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    });
    if (res.ok) {
      router.push("/");
      router.refresh();
    } else {
      setError(res.status === 401 ? "密碼錯誤，請再試一次" : "系統目前無法登入，請聯絡管理員");
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 flex items-center justify-center z-50" style={{ background: "#faf7f1" }}>
      <div className="w-full max-w-sm mx-4">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-sm mb-4" style={{ background: "#241f1b" }}>
            <Heart className="w-5 h-5" style={{ color: "#C8C2B8" }} />
          </div>
          <h1 className="text-xl font-bold" style={{ color: "#241f1b" }}>意一堂健康管理系統</h1>
          <p className="text-sm mt-1" style={{ color: "#8b8076" }}>請輸入存取密碼以繼續</p>
        </div>

        <div className="rounded-sm p-6" style={{ background: "#FFFFFF", border: "1px solid #ece5da" }}>
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4" style={{ color: "#b3a99d" }} />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="輸入密碼"
                className="w-full pl-9 pr-4 py-2.5 text-sm rounded-sm focus:outline-none focus:ring-1"
                style={{ border: "1px solid #d8cfc3" }}
                autoFocus
                autoComplete="current-password"
              />
            </div>

            {error && (
              <p className="text-xs text-red-600 text-center">{error}</p>
            )}

            <button
              type="submit"
              disabled={loading || !password}
              className="w-full py-2.5 text-sm font-medium rounded-sm transition-opacity disabled:opacity-50"
              style={{ background: "#5c4638", color: "#faf7f1" }}>
              {loading ? "驗證中..." : "進入系統"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
