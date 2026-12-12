// Plain-English descriptions of the identity rule, shared by the contact page and the rule page.
// These texts ARE the written rule that the brief asks to be visible inside the app.

export const METHOD_INFO: Record<string, { pass: string; title: string; confidence: string; merges: boolean; text: string }> = {
  pass0_exact_duplicate: {
    pass: "0", title: "Exact duplicate row", confidence: "Certain", merges: true,
    text: "The very same row arrived twice (same id, same content). The second copy is folded onto the first and counted only once.",
  },
  pass1_email: {
    pass: "1", title: "Same email", confidence: "High", merges: true,
    text: "Two rows carry the same email once cleaned up (trimmed, lower-case, '+tag' removed). They are one person, unless their first names are clearly different (see 'Shared email').",
  },
  pass2_phone: {
    pass: "2", title: "Same phone, no email", confidence: "High", merges: true,
    text: "A row with no email and the same mobile number as another row. Used for class sign-ups, which never carry an email.",
  },
  pass3_phone_flag: {
    pass: "3", title: "Same phone, different emails", confidence: "Medium", merges: true,
    text: "Same mobile number but two different email addresses. Merged, and flagged so a human can double-check.",
  },
  pass4_review_queued: {
    pass: "4", title: "Queued for review", confidence: "Low", merges: false,
    text: "Looks possibly like another contact (same name and city, a shared email, an ambiguous phone) but the evidence is not strong enough. It is NOT merged: a person decides.",
  },
  pass5_unique: {
    pass: "5", title: "Nothing matched", confidence: "n/a", merges: false,
    text: "Nothing links this row to any other row, so it stays as its own contact. These are not failures: they are the size of the identity problem.",
  },
};

export const REVIEW_REASON: Record<string, string> = {
  shared_email_different_names:
    "Same email address, but clearly different first names (for example a parent and a child booking with one address).",
  phone_matches_several_contacts:
    "The phone number matches more than one possible contact, so it cannot choose between them.",
  same_phone_names_differ:
    "Same phone number but the names contradict each other.",
  same_phone_different_emails_names_differ:
    "Same phone number and different emails, and the names contradict each other.",
  same_name_same_city:
    "Same name and same city, but no email or phone in common. Could be one person with a second number, or two people with the same name.",
};
