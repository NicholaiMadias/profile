import Link from "next/link";
import { pageMetadata } from "../../../lib/page-metadata";
import ARFExam from "../../../components/ARFExam";
export const metadata = pageMetadata("/academy/arf", {
 title: "California ARF Administrator Practice Exam | Nexus LMS",
 description: "Free unofficial 75-question timed Adult Residential Facility administrator practice exam."
});
export default function Page() {
 return <div className="container page">
 <p className="exam-back"><Link href="/academy">← Back to Certification Academy</Link></p>
 <h1>California ARF administrator practice exam</h1>
 <p>75 questions · 90 minutes · Free guest access</p>
 <ARFExam />
 <p>Original, unofficial study material. Not an official CDSS exam or a substitute for approved training. Consult <a href="https://www.cdss.ca.gov/inforesources/community-care/administrator-certification">CDSS administrator certification guidance</a>.</p>
 </div>;
}
