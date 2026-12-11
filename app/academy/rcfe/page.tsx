import Link from "next/link";
import { pageMetadata } from "../../../lib/page-metadata";
import RCFEExam from "../../../components/RCFEExam";
export const metadata = pageMetadata("/academy/rcfe", {
 title: "California RCFE Administrator Practice Exam | Nexus LMS",
 description: "Free unofficial 100-question timed Residential Care Facility for the Elderly administrator practice exam."
});
export default function Page() {
 return <div className="container page">
 <p><Link href="/academy">← Certification Academy</Link> · <Link href="/academy/arf">ARF practice exam</Link></p>
 <h1>California RCFE administrator practice exam</h1>
 <p>100 questions · 120 minutes · 70% practice passing score · Free guest access</p>
 <RCFEExam />
 <p>Original, unofficial study material. Not an official CDSS exam or a substitute for approved training. Consult <a href="https://www.cdss.ca.gov/inforesources/community-care/administrator-certification">CDSS administrator certification guidance</a> and current Title 22 Division 6 Chapter 8 regulations.</p>
 </div>;
}
