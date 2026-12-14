type WhatsAppBrandIconProps = { className?: string };

export function WhatsAppBrandIcon({ className = "whatsapp-brand-icon" }: WhatsAppBrandIconProps) {
  return <svg className={className} viewBox="0 0 448 512" role="img" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
    <path fill="currentColor" d="M380.9 97.1C339 55.1 283.2 32 223.9 32 101.5 32 1.9 131.6 1.9 254c0 39.1 10.2 77.3 29.6 111L0 480l117.7-30.9c32.4 17.7 68.9 27 106.1 27h.1c122.3 0 224.1-99.6 224.1-222 0-59.3-25-115-67.1-157zM223.9 438.7c-33.2 0-65.7-8.9-94-25.7l-6.7-4-69.8 18.3 18.6-68.1-4.4-7C49.1 322.4 39 288.6 39 254 39 152.1 122 69.1 224 69.1c49.4 0 95.8 19.3 130.7 54.3s58.1 81.4 58 130.8c0 101.9-86.9 184.5-188.8 184.5zm101.3-138.2c-5.5-2.8-32.8-16.2-37.9-18-5.1-1.9-8.8-2.8-12.5 2.8s-14.3 18-17.6 21.8c-3.2 3.7-6.5 4.2-12 1.4-32.7-16.4-54.1-29.3-75.5-66.4-5.7-9.8 5.7-9.1 16.4-30.3 1.8-3.7.9-6.9-.5-9.7s-12.5-30.1-17.1-41.2c-4.5-10.8-9.1-9.3-12.5-9.5-3.2-.2-6.9-.2-10.6-.2s-9.7 1.4-14.8 6.9c-5.1 5.5-19.4 19-19.4 46.3s19.9 53.7 22.6 57.4c2.8 3.7 39.1 59.7 94.7 83.7 35.2 15.2 49 16.5 66.6 13.9 10.7-1.6 32.8-13.4 37.4-26.4 4.6-13 4.6-24.1 3.2-26.4-1.3-2.5-5-3.9-10.5-6.6z" />
  </svg>;
}

export default function WhatsAppFloat() {
  const message = encodeURIComponent("Hi CleanExif, I need help with your plans and watermark tool.");
  return <aside className="whatsapp-support-landmark ce-whatsapp-support" aria-label="CleanExif support">
    <a className="whatsapp-float ce-whatsapp-float" href={"https://wa.me/923197013743?text=" + message} target="_blank" rel="noreferrer" aria-label="Chat with CleanExif on WhatsApp" title="Chat with us on WhatsApp">
      <WhatsAppBrandIcon />
    </a>
  </aside>;
}
