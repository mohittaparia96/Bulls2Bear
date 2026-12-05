import Legal from '@/components/Legal';
export const metadata = { title: 'Privacy policy', description: 'How bulls2bear collects, uses and protects your personal data, your rights, and how to contact our grievance officer.', alternates: { canonical: '/privacy' } };

export default function Privacy() {
  return (
    <Legal title="Privacy policy">
      <p>This policy explains what personal data bulls2bear collects, why, and the choices you have, in line with the Digital Personal Data Protection Act, 2023.</p>
      <h2>What we collect</h2>
      <ul>
        <li>Account details: name, email, optional mobile number, and a securely hashed password.</li>
        <li>Purchase records: course, amount, order and payment IDs (card, UPI and bank details are handled only by Razorpay).</li>
        <li>Learning data: chapters watched and playback progress.</li>
        <li>Security data: device/browser type and IP address for active sessions, used to protect your account.</li>
        <li>Enquiry, webinar, waitlist and newsletter form submissions.</li>
        <li>How you found us: the campaign tags in the link you arrived from (for example utm_source), saved with your sign-up.</li>
      </ul>
      <h2>How we use it</h2>
      <p>To provide course access, process payments, send receipts and service emails, prevent account sharing and fraud, respond to enquiries, and, only with your consent, send the newsletter and measure our marketing.</p>
      <h2>Cookies and analytics</h2>
      <p>One essential cookie keeps you logged in, and a second, non-secret cookie tells our pages that you are logged in. Analytics and advertising tools (such as Google Analytics and the Meta pixel) load only if you choose “Accept” in the cookie banner. You can change your choice any time from “Cookie settings” in the footer.</p>
      <h2>Sharing</h2>
      <p>We share data only with service providers needed to run the platform (payment gateway, video hosting, email, cloud hosting and, if you consent, analytics and advertising providers) under confidentiality obligations. We never sell your data.</p>
      <h2>Retention</h2>
      <p>We keep account and learning data while your account is active. Purchase records are kept as long as tax law requires. Newsletter data is kept until you unsubscribe. Security logs are kept for up to 12 months.</p>
      <h2>Age</h2>
      <p>bulls2bear is for adults. You must be 18 or older to create an account, buy a course or join the newsletter.</p>
      <h2>Your rights</h2>
      <p>You may ask to access, correct or delete your data, withdraw consent, or nominate someone to act for you, by writing to the grievance officer below. Every newsletter has a one-click unsubscribe link. If you are not satisfied with our reply, you may complain to the Data Protection Board of India.</p>
    </Legal>
  );
}
