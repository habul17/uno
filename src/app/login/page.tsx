import { LoginButton } from "@/components/LoginButton";
import { TestLogin } from "@/components/TestLogin";
import { testLoginEmail } from "@/lib/auth";

export default function Login() {
  return (
    <main className="shell">
      <div className="words login">
        <h1 className="t-title">Uno</h1>
        <LoginButton />
        {testLoginEmail && <TestLogin email={testLoginEmail} />}
      </div>
    </main>
  );
}
