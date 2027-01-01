// A made-up company with typical mistakes, shown on the public sample page.

import { runAudit } from "./index";
import type { AuditInput } from "./types";

export const SAMPLE_INPUT: AuditInput = {
  company: "Northgate Heating (example)",
  asOf: "2026-12-01T09:00:00Z",
  site: {
    requestedUrl: "https://northgate-heating.example",
    brokenLinks: [{ url: "https://northgate-heating.example/prices", status: 404, from: "https://northgate-heating.example/" }],
    pages: [{
      url: "https://northgate-heating.example/",
      html: `<!DOCTYPE html><html><head><title>Home</title><meta name="viewport" content="width=device-width, user-scalable=no"></head><body>
<nav><a href="/">Home</a><a href="/prices">Prices</a><a href="/contact">Contact</a><a href="https://facebook.com/"><img src="fb.png"></a></nav>
<h1>Welcome to Northgate Heating</h1>
<p>We are the UK's leading heating company and we offer innovative solutions for every home. Our state-of-the-art boilers are second to none.</p>
<p>We have been fitting boilers for many years. Our tradesmen arrive on time, and when the customer calls he always speaks to our own office.</p>
<p>Our new smart thermostat is so easy your grandmother could use it. Results are guaranteed.</p>
<h2>Why choose us</h2><p>We provide tailored solutions with a value-added service. Our team is proud of our work and we stand behind everything we do.</p>
<img src="van.jpg"><img src="boiler.jpg"><img src="team.jpg">
<h2>Ask us a question</h2><form><input name="name" placeholder="Name"><input type="email" name="email" placeholder="Email"><textarea name="msg" placeholder="Message"></textarea><button>Send</button></form>
<footer>© 2021 Northgate Heating</footer></body></html>`,
    }],
  },
  ads: [{ name: "Winter offer", platform: "Facebook / Instagram", text: "HURRY!!! Limited time only!\nAre you broke after Christmas? Get a new boiler today.\nYou'd be crazy to miss it." }],
  sales: [{
    name: "First email to landlords", kind: "Sales email",
    text: "Subject: Re: your properties\nDear Sirs,\nWe are a leading heating company and we work with landlords across the region. We have a dedicated team and our service is excellent. We pride ourselves on our quality and our people.\nOur manpower lets us cover any size of portfolio. We would love to tell you about our history and our values.\nKind regards,\nNorthgate Heating",
  }],
};

export const sampleReport = () => runAudit(SAMPLE_INPUT).report;
