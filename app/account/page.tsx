import { GuestAccount } from "../../components/GuestAccount";
import { pageMetadata } from "../../lib/page-metadata";

export const metadata = {
  ...pageMetadata("/account", {
    title: "Guest progress | Nicholai.online",
    description: "Practice results stored in this browser. No account is created.",
  }),
  robots: { index: false, follow: false },
};

export default function Account() {
  return (
    <div className="container page">
      <p className="eyebrow">YOUR JOURNEY</p>
      <h1>A simple start.</h1>
      <GuestAccount />
    </div>
  );
}
