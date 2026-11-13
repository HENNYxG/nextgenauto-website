// Published in the carsnextgen Resend account. IDs remain stable when an
// administrator renames a template or publishes an edited version.
export const resendTemplateIds = Object.freeze({
  'nextgen-airport-pickup-en-v1': '4c249ce6-eccd-4a57-820c-022162e94d3e',
  'nextgen-airport-pickup-es-v1': 'b91f2d3c-3471-4f22-a6d0-188453770e52',
  'nextgen-airport-pickup-nl-v1': '37dc9109-5b6e-4f68-ac33-99486e4cec2d',
  'nextgen-booking-received-customer-en-v1': '9440372d-c362-4fef-9bc7-171be3665b38',
  'nextgen-booking-received-customer-es-v1': '11579fda-7886-47d5-b318-6573529ae59c',
  'nextgen-booking-received-customer-nl-v1': 'a834b49c-4e74-4606-bcbf-fe61a83ab027',
  'nextgen-booking-received-team-en-v1': 'b7a871f9-d65c-4feb-baef-d3bd46f878d6',
  'nextgen-booking-received-team-es-v1': 'f4678f45-45ce-4e3a-bdce-98580bee0466',
  'nextgen-booking-received-team-nl-v1': '38ac8534-40b0-483d-bf54-a7727136c416',
  'nextgen-booking-confirmed-en-v1': 'bdc1cbe8-0a4b-4ffb-96ef-fbfa5afce9fa',
  'nextgen-booking-confirmed-es-v1': '78071ab2-b6d7-434d-aa92-9c0d4be288f1',
  'nextgen-booking-confirmed-nl-v1': 'acb5ba69-38cf-4367-b848-086e711e398a',
  'nextgen-booking-rejected-en-v1': '63408157-2d32-43aa-ac91-1ad5eab4e572',
  'nextgen-booking-rejected-es-v1': '7cb24fec-895a-4239-8e74-8a782f29c309',
  'nextgen-booking-rejected-nl-v1': '04eee43b-e086-4b39-87eb-864b0a26333c',
  'nextgen-website-contact-v1': '5964527e-c6b5-4229-a4a4-efba11956b17',
})

export function publishedTemplateId(alias) {
  const id = resendTemplateIds[alias]
  if (!id) throw new Error(`No published Resend template is registered for ${alias}.`)
  return id
}
