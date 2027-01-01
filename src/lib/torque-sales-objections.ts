/** Conservative, general customer guidance. These authored examples are not
 * recovered trainer transcripts, and are neither quotes nor valuations. */
export type TorqueObjectionKind =
  | "BROWSING" | "DECISION_TIME" | "OTHER_DECISION_MAKER"
  | "COMPETING_OFFER" | "TRADE_VALUE" | "CREDIT_CONCERN"
  | "PRIVACY_CONCERN" | "CONDITION_CONCERN" | "DISTANCE_OR_TIME"
  | "PRICE_NEGOTIATION" | "COURTESY" | "HUMAN_REQUEST"
  | "PROCESS_OVERVIEW" | "TEST_DRIVE_STEP" | "TRADE_APPRAISAL_STEP"
  | "FIGURES_STEP" | "PURCHASE_STEP" | "DELIVERY_STEP";

export type TorqueObjectionGuidance = { kind: TorqueObjectionKind; answer: string };

/** Green Room human-request rule: stop qualification, not a transfer receipt. */
export function explicitlyRequestsHuman(text: string): boolean {
  return /\b(?:can i|could i|may i|let me|i (?:want|need) to|i(?:'d| would) like to) (?:talk|speak|chat) (?:to|with) (?:a |the |an )?(?:real (?:person|human)|human|person|salesperson|sales (?:person|manager)|manager|representative)\b/.test(text)
    || /^(?:please )?(?:transfer|connect) me (?:to|with) (?:a |the |an )?(?:real (?:person|human)|human|person|salesperson|manager|representative)\b/.test(text);
}

/** Only explicit deferral or a request to consult someone else interrupts the
 * current pitch. Browsing, researching and asking about options are not refusals. */
export function explicitlyDefersSales(text: string): boolean {
  return /\b(?:i (?:need|want) (?:some time )?to think (?:about it|it over)|i(?:'m| am) not ready to (?:buy|decide)|(?:i (?:need|want|have) to|let me) (?:talk|check|discuss|speak) (?:to|with) my (?:spouse|wife|husband|partner|family)|i(?:'ll| will) get back to you)\b/.test(text);
}

export function deferredSalesGuidance(text: string): TorqueObjectionGuidance | null {
  if (!explicitlyDefersSales(text)) return null;
  if (/\b(?:spouse|wife|husband|partner|family)\b/.test(text)) return {
    kind: "OTHER_DECISION_MAKER",
    answer: "Absolutely. Take the time to decide together. If it helps, you can share the vehicle details, the written quote and anything you still need to verify. I'll pause this search for now; if you want to return, you can start a new search whenever you're ready.",
  };
  return {
    kind: "DECISION_TIME",
    answer: "That's completely fair. Take the time you need. I'll pause the search rather than keep pitching. If there's an unanswered question later, bring it back or start a fresh search when you're ready.",
  };
}

/** Narrow exact-topic recognizers. The caller excludes explicit search, exact
 * vehicle references, and conflicting active requests before invoking this. */
export function resolveAdditionalSalesObjection(text: string): TorqueObjectionGuidance | null {
  if (/\b(?:don'?t|do not|won'?t|will not) (?:want to )?(?:give|share|provide|enter|hand over) (?:you |out )?(?:my )?(?:phone number|email address|social security number|ssn|personal information|contact details)\b/.test(text)
      || /\b(?:why (?:do you need|must i give)|do i (?:have|need) to (?:give|share|provide|enter))\b[\s\S]*\b(?:phone number|email address|social security number|ssn|personal information)\b/.test(text)) return {
    kind: "PRIVACY_CONCERN",
    answer: "You don't need to share sensitive personal information in this chat to ask vehicle questions. Don't enter Social Security, bank, card or identity-document details here. If you later choose an application or follow-up, ask what information is required, why, and use the dealership's authorized secure channel. No contact request has been submitted by this answer.",
  };
  if (/\b(?:another|other|different) (?:dealer|dealership)\b/.test(text) && /\b(?:cheaper|lower (?:price|offer)|better (?:price|deal)|less money|costs less)\b/.test(text)) return {
    kind: "COMPETING_OFFER",
    answer: "It's reasonable to shop around. I'd compare both itemized written out-the-door quotes on the same year, trim, equipment, condition, mileage and applicable incentive terms. I can't verify or promise to beat another dealer's offer. If you'd like to continue, which part is different: the vehicle, the final price, or the terms?",
  };
  if (/\b(?:trade[- ]?in|trade (?:value|offer|allowance)|my trade)\b/.test(text) && /\b(?:too low|worth more|not enough|lowball|owe more|upside down|negative equity|unfair)\b/.test(text)) return {
    kind: "TRADE_VALUE",
    answer: "I understand not wanting to undervalue your trade. A trade appraisal depends on the exact vehicle, mileage, condition, history and market evidence. A loan payoff is separate from its value; if a balance remains, make sure it appears clearly in the written transaction. I can't promise a trade value or payoff. If you want to proceed, ask for an itemized appraisal and payoff confirmation from the authorized parties.",
  };
  if (/\b(?:bad credit|poor credit|credit (?:is|isn't) (?:bad|great|good)|credit score (?:is )?low|worried about (?:my )?credit|been denied|turned down for (?:a )?loan)\b/.test(text)) return {
    kind: "CREDIT_CONCERN",
    answer: "I understand that concern. A credit decision comes from the lender through an authorized application; I can't promise approval, a rate, or suggest changing information to qualify. You can ask the lender about its process, required documents and whether a credit inquiry is involved before deciding. Please do not share credit reports or sensitive identity details in this chat.",
  };
  if (/\b(?:worried|concerned|nervous|don't trust|do not trust|scared)\b[\s\S]*\b(?:used (?:car|vehicle|truck|suv)|condition|accident|history|reliability|warranty|mechanical|hidden damage)\b/.test(text)
      || /\b(?:what if|how (?:do|can) i know)\b[\s\S]*\b(?:accident|hidden damage|mechanical problems|breaks down|warranty)\b/.test(text)) return {
    kind: "CONDITION_CONCERN",
    answer: "That's a fair concern. Ask for VIN-specific history, inspection and reconditioning records, and the written warranty or applicable as-is terms. A history report isn't a guarantee of condition; an independent inspection can provide more information. I can't confirm the vehicle's condition or warranty from general model information. Which concern matters most to you: condition, history, or coverage?",
  };
  if (/\b(?:dealership|dealer|store) (?:is )?(?:too far|far away)\b|\b(?:too far to drive|don't have time to (?:come in|visit|drive there)|can't make it to the dealership)\b/.test(text)) return {
    kind: "DISTANCE_OR_TIME",
    answer: "I hear you. Before you spend time traveling, ask the dealership to verify the exact vehicle, equipment, current availability, and any agreed visit or delivery details. A remote walkaround or written quote may help if the dealer can provide one. I can't confirm a visit or delivery option here. Would written information be more useful first?",
  };
  if (/\b(?:price (?:is )?too high|too expensive|more than (?:i want to spend|my budget)|can you (?:do better on|lower) (?:the )?price|what(?:'s| is) your best price)\b/.test(text)) return {
    kind: "PRICE_NEGOTIATION",
    answer: "I hear you on the price. I can't authorize a discount or promise a deal. Do you mean the lowest advertised price, the full written out-the-door total, the monthly payment, or the equipment and value? We can look at that without changing your stated budget.",
  };
  if (/\b(?:just (?:looking|browsing)|shopping around|not in a hurry)\b/.test(text) && /\btrucks?\b/.test(text) && /\bsedans?\b/.test(text)) return {
    kind: "BROWSING",
    answer: "No rush. A truck can make sense if you need a bed, towing or hauling; a sedan may be easier for everyday commuting and parking. Exact capability and costs vary by model. If you'd like, we can narrow it down by the kind of driving you actually do.",
  };
  if (/\b(?:just (?:looking|browsing)|shopping around|not in a hurry)\b/.test(text) && /\btrucks?\b/.test(text) && /\bsuvs?\b/.test(text)) return {
    kind: "BROWSING",
    answer: "No rush. A truck may be useful for hauling or towing, while an SUV offers enclosed cargo and passenger space. The right choice depends on the exact vehicle. What will you use it for most often?",
  };
  if (/^(?:i(?:'m| am) )?just (?:looking|browsing|shopping around)[.!\s]*$/.test(text) ||
      /^(?:i(?:'m| am) )?only (?:looking|browsing)[.!\s]*$/.test(text)) return {
    kind: "BROWSING",
    answer: "That's no problem. You're welcome to explore without making a commitment. If you'd like help narrowing things down, tell me what you use your vehicle for or what you're curious about. Otherwise, take a look at your own pace.",
  };
  if (/^(?:thanks|thank you|thank you very much|appreciate it)[.!\s]*$/.test(text)) return {
    kind: "COURTESY",
    answer: "You're welcome. I'm here if you have another question.",
  };
  return null;
}

/** Provisional online journey help, not a founder-approved store sales sequence
 * or an authoritative CRM transition. Individual steps may be revisited. */
export function resolveSalesProcessQuestion(text: string): TorqueObjectionGuidance | null {
  if (/\b(?:how (?:does|do) (?:the )?(?:car |vehicle )?(?:buying|purchase|sales) process (?:work|go)|what (?:are|is) the (?:steps|process) (?:to|for) (?:buying|buy|purchasing|purchase) (?:a )?(?:car|vehicle)|walk me through (?:the )?(?:car |vehicle )?(?:buying|purchase|sales) process)\b/.test(text)) return {
    kind: "PROCESS_OVERVIEW",
    answer: "We can go at your pace. First let's understand your needs and budget, narrow the options, verify the exact vehicle and its features, and review it in person or arrange a test drive with the dealership if you want. If you have a trade, ask for an appraisal; then review an itemized written quote and any authorized financing terms before deciding. The dealership confirms paperwork and delivery. Afterward, you can ask about ownership support. Where are you in that process today?",
  };
  if (/\b(?:can i|how (?:do|can) i|i(?:'d| would) like to|i want to) (?:schedule |book |arrange |set up |take |go on )?(?:a )?test[- ]drive\b/.test(text)) return {
    kind: "TEST_DRIVE_STEP",
    answer: "A test drive can help you evaluate the vehicle. Decide which exact vehicle you want to drive and ask the dealership to confirm availability, timing and any requirements. I haven't booked an appointment. If you're comfortable continuing, the next step is to identify the exact vehicle and request confirmation from the dealership.",
  };
  if (/\b(?:how (?:does|do) (?:a |the |my )?trade[- ]?in (?:work|process work)|what do i need (?:for|to get) (?:a |my )?trade(?:[- ]in)? appraisal|can i get (?:my trade appraised|a trade appraisal))\b/.test(text)) return {
    kind: "TRADE_APPRAISAL_STEP",
    answer: "A trade appraisal starts with the vehicle's year, make, model, mileage and condition. An authorized appraiser can verify the exact VIN and history; a lender can confirm any payoff separately. No trade value has been established here. Ask for the written appraisal and how it affects the itemized purchase figures.",
  };
  if (/\b(?:can i get (?:the |an? )?(?:written quote|itemized quote|purchase figures)|what (?:figures|numbers|paperwork) (?:do i|should i) (?:need|review|check) (?:before buying|before i buy|before i decide))\b/.test(text)) return {
    kind: "FIGURES_STEP",
    answer: "Ask for a written itemized quote for the exact vehicle, including applicable taxes, fees, incentives and trade/payoff treatment. If financing is involved, review the lender's actual terms and total cost before deciding. I can help you identify questions, but I can't confirm figures or authorize a deal.",
  };
  if (/^(?:i(?:'m| am) ready to (?:buy|purchase)(?: (?:it|this car|this vehicle))?|i want to (?:buy|purchase) (?:it|this car|this vehicle))[.!\s]*$/.test(text)) return {
    kind: "PURCHASE_STEP",
    answer: "Great. Before you commit, confirm the exact vehicle, its condition and equipment, availability, the itemized written total, and any lender terms. The dealership must confirm the sale and paperwork; nothing has been reserved, submitted or purchased through this message. If you're ready, you can ask the dealership to review those details with you.",
  };
  if (/\b(?:what (?:happens|do i do) (?:after|at) (?:delivery|pickup)|what (?:do i|should i) (?:check|review) (?:at|before) (?:delivery|pickup)|what happens after i buy (?:the |a )?(?:car|vehicle))\b/.test(text)) return {
    kind: "DELIVERY_STEP",
    answer: "At delivery, review the paperwork and agreed terms with the dealership, confirm the exact vehicle and condition, ask about keys and equipment, and get the applicable warranty, maintenance and ownership-support information. Confirm insurance and any registration requirements through the appropriate authorized channels. Nothing here confirms a sale or schedules delivery.",
  };
  return null;
}
