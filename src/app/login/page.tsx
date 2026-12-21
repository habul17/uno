import { LoginButton } from "@/components/LoginButton";
import { TestLogin } from "@/components/TestLogin";
import { testLoginEmail } from "@/lib/auth";

export default function Login() {
  return (
    <main className="shell">
      <div className="body login">
        <h1>Uno</h1>
        <p className="mu">One day at a time.</p>
        <div>
          <LoginButton />
        </div>
        {testLoginEmail && <TestLogin email={testLoginEmail} />}
      </div>
    </main>
  );
}
