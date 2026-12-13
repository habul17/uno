import { LoginButton } from "@/components/LoginButton";

export default function Login() {
  return (
    <main className="shell" style={{ paddingTop: 160 }}>
      <h1>Uno</h1>
      <p className="mu">One app per week.</p>
      <div><LoginButton /></div>
    </main>
  );
}
