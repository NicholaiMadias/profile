import Link from "next/link";
import { BibleQuiz } from "../../../components/BibleQuiz";
import { pageMetadata } from "../../../lib/page-metadata";

export const metadata = pageMetadata("/arcade/bible-quiz", {
  title: "Bible quiz | Nicholai.online",
  description: "A self-paced Scripture quiz in the arcade.",
});

export default function QuizPage() {
  return (
    <div className="container page narrow">
      <Link className="text-link" href="/arcade">
        ← All games
      </Link>
      <p className="eyebrow">LEARN AT YOUR OWN PACE</p>
      <h1>A closer look at Scripture.</h1>
      <BibleQuiz />
    </div>
  );
}
