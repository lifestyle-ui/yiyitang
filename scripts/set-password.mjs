// Sets the login password for the whole system: npm run password:set
// Only a salted hash is stored; everyone has to sign in again afterwards.
import "dotenv/config";
import { randomBytes, scryptSync } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const MIN_LENGTH = 12;
const ENTER = [10, 13];
const BACKSPACE = [8, 127];
const CTRL_C = 3;

if (!process.stdin.isTTY) {
  console.error("請在終端機視窗裡執行這個指令。");
  process.exit(1);
}

function ask(label) {
  return new Promise((resolve) => {
    const { stdin, stdout } = process;
    let value = "";
    stdout.write(label);
    stdin.setRawMode(true);
    stdin.setEncoding("utf8");
    stdin.resume();
    const onData = (chunk) => {
      for (const ch of chunk) {
        const code = ch.codePointAt(0);
        if (code === CTRL_C) {
          stdout.write("\n已取消，密碼沒有改變。\n");
          process.exit(1);
        } else if (ENTER.includes(code)) {
          stdin.off("data", onData);
          stdin.setRawMode(false);
          stdin.pause();
          stdout.write("\n");
          resolve(value);
          return;
        } else if (BACKSPACE.includes(code)) {
          if (value) {
            value = value.slice(0, -1);
            stdout.write("\b \b");
          }
        } else if (code >= 32) {
          value += ch;
          stdout.write("*");
        }
      }
    };
    stdin.on("data", onData);
  });
}

let password;
for (;;) {
  password = await ask(`請輸入新密碼（至少 ${MIN_LENGTH} 個字），打完按 Enter：`);
  if (!/^[!-~]+$/.test(password)) {
    console.log("→ 只能用英文、數字和符號，不能有空格或中文。請再試一次。\n");
    continue;
  }
  if (password.length < MIN_LENGTH) {
    console.log(`→ 太短了，至少要 ${MIN_LENGTH} 個字。請再試一次。\n`);
    continue;
  }
  if ((await ask("請再輸入一次相同的密碼，按 Enter：")) === password) break;
  console.log("→ 兩次不一樣，請重新輸入。\n");
}
process.stdin.destroy(); // otherwise the open input can keep the process running

const salt = randomBytes(16);
const key = scryptSync(password, salt, 64);
const value = ["scrypt", salt.toString("hex"), key.toString("hex")].join("$");

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});

// The newest file name wins, see src/lib/session.ts
const bucket = supabase.storage.from("system-settings");
const { error } = await bucket.upload(`password/${Date.now()}.txt`, value, { contentType: "text/plain" });

if (error) {
  console.error("儲存失敗，密碼沒有改變：", error.message);
  process.exitCode = 1;
} else {
  console.log("\n完成！新密碼已設定好。");
}
