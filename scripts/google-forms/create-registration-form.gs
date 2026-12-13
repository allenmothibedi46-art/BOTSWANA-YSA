function createYSACRegistration() {
  const form = FormApp.create(
    "BOTSWANA YSA CONFERENCE 2026 – OFFICIAL REGISTRATION"
  );

  form.setDescription(
    "KNOWN BY NAME, REFINED FOR PURPOSE\n" +
    "He knows you. He refines you. He prepares you.\n\n" +
    "17–21 December 2026\n" +
    "Venue: Palapye, Botswana\n" +
    "Registration fee: P250\n\n" +
    "Please complete this form accurately. " +
    "Your information will be accessible only to authorised organisers."
  );

  form.setConfirmationMessage(
    "Thank you for registering for Botswana YSA Conference 2026! " +
    "Your registration has been received."
  );

  form.setAllowResponseEdits(false);
  form.setShowLinkToRespondAgain(false);
  form.setShowSummary(false);

  // Private organiser response spreadsheet
  const sheet = SpreadsheetApp.create(
    "PRIVATE – Botswana YSA Conference 2026 Registrations"
  );

  form.setDestination(
    FormApp.DestinationType.SPREADSHEET,
    sheet.getId()
  );

  // PERSONAL INFORMATION
  form.addSectionHeaderItem().setTitle("SECTION 1 – PERSONAL INFORMATION");

  form.addTextItem().setTitle("Full name").setRequired(true);
  form.addTextItem().setTitle("Preferred name").setRequired(false);
  form.addDateItem().setTitle("Date of birth").setRequired(true);

  form.addMultipleChoiceItem()
    .setTitle("Gender")
    .setChoiceValues(["Male", "Female"])
    .setRequired(true);

  form.addTextItem().setTitle("Phone number").setRequired(true);
  form.addTextItem().setTitle("Email address").setRequired(true);

  form.addListItem()
    .setTitle("T-shirt size")
    .setChoiceValues(["XS", "S", "M", "L", "XL", "XXL", "XXXL"])
    .setRequired(true);

  form.addFileUploadItem()
    .setTitle("Upload your profile photograph")
    .setMaxFiles(1)
    .setRequired(true);

  // CHURCH INFORMATION
  form.addPageBreakItem().setTitle("SECTION 2 – CHURCH INFORMATION");

  form.addTextItem().setTitle("Ward / Branch").setRequired(true);
  form.addTextItem().setTitle("Stake / District").setRequired(true);
  form.addTextItem().setTitle("Current Church calling").setRequired(false);

  form.addMultipleChoiceItem()
    .setTitle("Have you received your Bishop's endorsement?")
    .setChoiceValues(["Yes", "No", "Pending"])
    .setRequired(true);

  form.addFileUploadItem()
    .setTitle("Upload your Bishop's endorsement form")
    .setMaxFiles(1)
    .setRequired(false);

  // ATTENDANCE
  form.addPageBreakItem().setTitle("SECTION 3 – CONFERENCE ATTENDANCE");

  form.addMultipleChoiceItem()
    .setTitle("Will you attend the conference?")
    .setChoiceValues(["Yes", "No"])
    .setRequired(true);

  form.addCheckboxItem()
    .setTitle("Which conference activities interest you?")
    .setChoiceValues([
      "Sports and recreation",
      "Spiritual sessions",
      "Talent show",
      "Music and karaoke",
      "Service activities",
      "Social activities",
      "All activities"
    ])
    .setRequired(false);

  // DIETARY INFORMATION
  form.addPageBreakItem().setTitle("SECTION 4 – DIETARY REQUIREMENTS");

  form.addParagraphTextItem()
    .setTitle("Do you have any dietary requirements?")
    .setRequired(false);

  form.addParagraphTextItem()
    .setTitle("Do you have any allergies we should know about?")
    .setRequired(false);

  // EMERGENCY CONTACT
  form.addPageBreakItem().setTitle("SECTION 5 – EMERGENCY CONTACT");

  form.addTextItem().setTitle("Emergency contact full name").setRequired(true);
  form.addTextItem().setTitle("Relationship").setRequired(true);
  form.addTextItem().setTitle("Emergency contact phone number").setRequired(true);

  // PARTICIPANT AGREEMENT
  form.addPageBreakItem().setTitle("SECTION 6 – PARTICIPANT AGREEMENT");

  form.addCheckboxItem()
    .setTitle("Participant commitment")
    .setChoiceValues([
      "I agree to respect the Church's standards, fellow participants, leaders and conference rules. I understand that serious misconduct may result in disciplinary action or removal from the conference."
    ])
    .setRequired(true);

  // Registration fee is informational only.
  // No payment questions or proof-of-payment uploads.

  Logger.log("REGISTRATION FORM: " + form.getPublishedUrl());
  Logger.log("ORGANISER EDIT LINK: " + form.getEditUrl());
  Logger.log("PRIVATE RESPONSE SHEET: " + sheet.getUrl());
}