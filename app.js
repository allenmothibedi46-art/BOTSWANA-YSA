/* =========================================================
   BOTSWANA YSA CONFERENCE 2026
   REGISTRATION APP
   ========================================================= */

document.addEventListener("DOMContentLoaded", () => {

  /* =========================================================
     SUPABASE
     ========================================================= */

  const SUPABASE_URL =
    "https://aqgwttwucetkpzceuitx.supabase.co";

  const SUPABASE_KEY =
    "sb_publishable_FzGxAPog3ejVpKO-xxZx1w_3QQqNIDC";

  const supabaseClient =
    supabase.createClient(
      SUPABASE_URL,
      SUPABASE_KEY
    );


  /* =========================================================
     ELEMENTS
     ========================================================= */

  const registrationForm =
    document.getElementById("registrationForm");

  const profilePhoto =
    document.getElementById("profilePhoto");

  const photoPreview =
    document.getElementById("photoPreview");

  const uploadText =
    document.getElementById("uploadText");

  const formMessage =
    document.getElementById("formMessage");

  const successSection =
    document.getElementById("success");

  const successNumber =
    document.getElementById("successNumber");

  const successQr =
    document.getElementById("successQr");

  const tagSection =
    document.getElementById("tag");

  const tagPhoto =
    document.getElementById("tagPhoto");

  const tagName =
    document.getElementById("tagName");

  const tagWard =
    document.getElementById("tagWard");

  const tagStake =
    document.getElementById("tagStake");

  const tagShirt =
    document.getElementById("tagShirt");

  const tagReg =
    document.getElementById("tagReg");

  const tagQr =
    document.getElementById("tagQr");

  const viewTagBtn =
    document.getElementById("viewTagBtn");

  const printTagBtn =
    document.getElementById("printTagBtn");

  const printTagBtn2 =
    document.getElementById("printTagBtn2");


  /* =========================================================
     CURRENT REGISTRATION
     ========================================================= */

  let currentRegistration = null;

  let currentPhotoDataUrl = "";


  /* =========================================================
     HELPER: SHOW MESSAGE
     ========================================================= */

  function showMessage(message, type = "") {

    if (!formMessage) return;

    formMessage.textContent = message;

    formMessage.className = "demo-note";

    if (type) {
      formMessage.classList.add(type);
    }

    formMessage.scrollIntoView({
      behavior: "smooth",
      block: "center"
    });
  }


  /* =========================================================
     HELPER: GET FILE EXTENSION
     ========================================================= */

  function getExtension(file) {

    if (!file || !file.name) {
      return "jpg";
    }

    const parts =
      file.name.split(".");

    if (parts.length < 2) {
      return "jpg";
    }

    return parts.pop()
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "") || "jpg";
  }


  /* =========================================================
     HELPER: CREATE UNIQUE FILE NAME
     ========================================================= */

  function createFileName(registrationNumber, file) {

    const extension =
      getExtension(file);

    const randomPart =
      Math.random()
        .toString(36)
        .substring(2, 10);

    return `${registrationNumber}-${Date.now()}-${randomPart}.${extension}`;
  }


  /* =========================================================
     HELPER: UPLOAD FILE
     
     IMPORTANT:
     We intentionally DO NOT use upsert:true.
     
     This means the upload only needs the INSERT policy
     that we already created for the Storage bucket.
     ========================================================= */

  async function uploadFile(
    bucketName,
    file,
    registrationNumber
  ) {

    if (!file) {
      return null;
    }

    const fileName =
      createFileName(
        registrationNumber,
        file
      );

    const filePath =
      fileName;

    const { data, error } =
      await supabaseClient
        .storage
        .from(bucketName)
        .upload(
          filePath,
          file,
          {
            cacheControl: "3600",
            contentType: file.type,
            upsert: false
          }
        );

    if (error) {

      console.error(
        `Upload error for ${bucketName}:`,
        error
      );

      throw new Error(
        `${bucketName} upload failed: ${error.message}`
      );
    }

    return data.path;
  }


  /* =========================================================
     PROFILE PHOTO PREVIEW
     ========================================================= */

  if (profilePhoto) {

    profilePhoto.addEventListener(
      "change",
      () => {

        const file =
          profilePhoto.files[0];

        if (!file) {

          currentPhotoDataUrl = "";

          if (photoPreview) {
            photoPreview.src = "";
            photoPreview.classList.add("hidden");
          }

          if (uploadText) {
            uploadText.textContent =
              "＋ Choose Photo";
          }

          return;
        }


        /* Validate image */

        if (!file.type.startsWith("image/")) {

          showMessage(
            "Please select a valid image file.",
            "error"
          );

          profilePhoto.value = "";

          return;
        }


        /* Maximum 5 MB */

        if (file.size > 5 * 1024 * 1024) {

          showMessage(
            "Profile photo must be 5 MB or smaller.",
            "error"
          );

          profilePhoto.value = "";

          return;
        }


        /* Update button text */

        if (uploadText) {

          uploadText.textContent =
            file.name;
        }


        /* Create preview */

        const reader =
          new FileReader();

        reader.onload = function (event) {

          currentPhotoDataUrl =
            event.target.result;

          if (photoPreview) {

            photoPreview.src =
              currentPhotoDataUrl;

            photoPreview.classList.remove(
              "hidden"
            );
          }
        };

        reader.readAsDataURL(file);
      }
    );
  }


  /* =========================================================
     CREATE REGISTRATION NUMBER
     ========================================================= */

  function createRegistrationNumber() {

    const year = "2026";

    const random =
      Math.floor(
        100000 +
        Math.random() * 900000
      );

    return `YSA-${year}-${random}`;
  }


  /* =========================================================
     GET SELECTED ACTIVITIES
     ========================================================= */

  function getActivities() {

    const checked =
      document.querySelectorAll(
        'input[name="activity"]:checked'
      );

    return Array.from(checked)
      .map(input => input.value);
  }


  /* =========================================================
     READ FILE
     ========================================================= */

  function getFileInput(id) {

    const input =
      document.getElementById(id);

    if (
      !input ||
      !input.files ||
      input.files.length === 0
    ) {
      return null;
    }

    return input.files[0];
  }


  /* =========================================================
     SUBMIT REGISTRATION
     ========================================================= */

  if (registrationForm) {

    registrationForm.addEventListener(
      "submit",
      async (event) => {

        event.preventDefault();


        /* -----------------------------------------------
           PREVENT DOUBLE SUBMISSION
           ----------------------------------------------- */

        const submitButton =
          registrationForm.querySelector(
            'button[type="submit"]'
          );

        if (submitButton) {

          submitButton.disabled = true;

          submitButton.textContent =
            "SUBMITTING...";
        }


        try {

          showMessage(
            "Preparing your registration...",
            ""
          );


          /* ---------------------------------------------
             GET VALUES
             --------------------------------------------- */

          const fullName =
            document.getElementById(
              "fullName"
            ).value.trim();

          const preferredName =
            document.getElementById(
              "preferredName"
            ).value.trim();

          const dob =
            document.getElementById(
              "dob"
            ).value;

          const gender =
            document.getElementById(
              "gender"
            ).value;

          const phone =
            document.getElementById(
              "phone"
            ).value.trim();

          const email =
            document.getElementById(
              "email"
            ).value.trim();

          const shirt =
            document.getElementById(
              "shirt"
            ).value;

          const ward =
            document.getElementById(
              "ward"
            ).value.trim();

          const stake =
            document.getElementById(
              "stake"
            ).value.trim();

          const calling =
            document.getElementById(
              "calling"
            ).value.trim();

          const bishopEndorsement =
            document.getElementById(
              "bishopEndorsement"
            ).value;

          const allDays =
            document.getElementById(
              "allDays"
            ).value;

          const diet =
            document.getElementById(
              "diet"
            ).value;

          const allergy =
            document.getElementById(
              "allergy"
            ).value.trim();

          const emergencyName =
            document.getElementById(
              "emergencyName"
            ).value.trim();

          const relationship =
            document.getElementById(
              "relationship"
            ).value.trim();

          const emergencyPhone =
            document.getElementById(
              "emergencyPhone"
            ).value.trim();

          const paymentStatus =
            document.getElementById(
              "paymentStatus"
            ).value;

          const paymentRef =
            document.getElementById(
              "paymentRef"
            ).value.trim();

          const consent =
            document.getElementById(
              "consent"
            ).checked;


          /* ---------------------------------------------
             FILES
             --------------------------------------------- */

          const profileFile =
            getFileInput(
              "profilePhoto"
            );

          const endorsementFile =
            getFileInput(
              "endorsementFile"
            );

          const paymentFile =
            getFileInput(
              "proofOfPayment"
            );


          /* ---------------------------------------------
             VALIDATION
             --------------------------------------------- */

          if (!fullName) {
            throw new Error(
              "Please enter your full name."
            );
          }

          if (!dob) {
            throw new Error(
              "Please enter your date of birth."
            );
          }

          if (!gender) {
            throw new Error(
              "Please select your gender."
            );
          }

          if (!phone) {
            throw new Error(
              "Please enter your phone number."
            );
          }

          if (!email) {
            throw new Error(
              "Please enter your email address."
            );
          }

          if (!ward) {
            throw new Error(
              "Please enter your Ward / Branch."
            );
          }

          if (!stake) {
            throw new Error(
              "Please enter your Stake / District."
            );
          }

          if (!bishopEndorsement) {
            throw new Error(
              "Please select your Bishop's endorsement status."
            );
          }

          if (!endorsementFile) {
            throw new Error(
              "Please upload your Bishop's endorsement."
            );
          }

          if (!allDays) {
            throw new Error(
              "Please select whether you will attend all four days."
            );
          }

          if (!emergencyName) {
            throw new Error(
              "Please enter your emergency contact name."
            );
          }

          if (!relationship) {
            throw new Error(
              "Please enter your emergency contact relationship."
            );
          }

          if (!emergencyPhone) {
            throw new Error(
              "Please enter your emergency contact phone."
            );
          }

          if (!paymentStatus) {
            throw new Error(
              "Please select your payment status."
            );
          }

          if (!paymentFile) {
            throw new Error(
              "Please upload your proof of payment."
            );
          }

          if (!consent) {
            throw new Error(
              "Please confirm that the information provided is accurate."
            );
          }


          /* ---------------------------------------------
             FILE SIZE VALIDATION
             --------------------------------------------- */

          if (
            profileFile &&
            profileFile.size > 5 * 1024 * 1024
          ) {

            throw new Error(
              "Profile photo must be 5 MB or smaller."
            );
          }

          if (
            endorsementFile.size >
            10 * 1024 * 1024
          ) {

            throw new Error(
              "Bishop's endorsement file must be 10 MB or smaller."
            );
          }

          if (
            paymentFile.size >
            10 * 1024 * 1024
          ) {

            throw new Error(
              "Proof of payment must be 10 MB or smaller."
            );
          }


          /* ---------------------------------------------
             CREATE REGISTRATION NUMBER
             --------------------------------------------- */

          const registrationNumber =
            createRegistrationNumber();


          /* ---------------------------------------------
             UPLOAD PROFILE PHOTO
             --------------------------------------------- */

          let profilePhotoPath = null;

          if (profileFile) {

            showMessage(
              "Uploading your profile photo...",
              ""
            );

            profilePhotoPath =
              await uploadFile(
                "profile-photos",
                profileFile,
                registrationNumber
              );
          }


          /* ---------------------------------------------
             UPLOAD BISHOP ENDORSEMENT
             --------------------------------------------- */

          let bishopEndorsementPath = null;

          if (endorsementFile) {

            showMessage(
              "Uploading Bishop's endorsement...",
              ""
            );

            bishopEndorsementPath =
              await uploadFile(
                "bishop-endorsements",
                endorsementFile,
                registrationNumber
              );
          }


          /* ---------------------------------------------
             UPLOAD PAYMENT PROOF
             --------------------------------------------- */

          let paymentProofPath = null;

          if (paymentFile) {

            showMessage(
              "Uploading proof of payment...",
              ""
            );

            paymentProofPath =
              await uploadFile(
                "payment-proofs",
                paymentFile,
                registrationNumber
              );
          }


          /* ---------------------------------------------
             PREPARE DATABASE RECORD
             --------------------------------------------- */

          showMessage(
            "Saving your registration...",
            ""
          );

console.log("REGISTRATION NUMBER:", registrationNumber);
          const registrationData = {

            reg_number:
  registrationNumber,

            full_name:
              fullName,

            preferred_name:
              preferredName || null,

            dob:
              dob,

            gender:
              gender,

            phone:
              phone,

            email:
              email,

            profile_photo_path:
              profilePhotoPath,

            branch_ward:
              ward,

            stake:
              stake,

            calling:
              calling || null,

            bishop_endorsement_status:
              bishopEndorsement,

            bishop_endorsement_path:
              bishopEndorsementPath,

            shirt:
              shirt || null,

            all_days:
              allDays,

            activities:
              getActivities(),

            diet:
              diet || "None",

            allergy:
              allergy || null,

            emergency_name:
              emergencyName,

            relationship:
              relationship,

            emergency_phone:
              emergencyPhone,

            payment_status:
              paymentStatus,

            payment_reference:
              paymentRef || null,

            payment_proof_path:
              paymentProofPath
          };


          /* ---------------------------------------------
             INSERT INTO REGISTRATIONS
             --------------------------------------------- */

          const { error } =
  await supabaseClient
    .from("registrations")
    .insert([
      registrationData
    ]);

          if (error) {

            console.error(
              "Registration database error:",
              error
            );

            throw new Error(
              `Registration could not be saved: ${error.message}`
            );
          }


          /* ---------------------------------------------
             SAVE CURRENT REGISTRATION
             --------------------------------------------- */

        currentRegistration =
  { ...registrationData };  


          currentRegistration._photoDataUrl =
            currentPhotoDataUrl;


          /* ---------------------------------------------
             SHOW SUCCESS
             --------------------------------------------- */

          if (successNumber) {

            successNumber.textContent =
              registrationNumber;
          }

/* =================================================
   QR CODE
   ================================================= */

const qrText =
`BOTSWANA YSA CONFERENCE 2026
Registration: ${registrationNumber}
Name: ${fullName}
Ward/Branch: ${ward}
Stake/District: ${stake}`;

function generateQR(element, size) {

    if (!element) {
        console.warn("QR element not found.");
        return;
    }

    const qrUrl =
        "https://quickchart.io/qr" +
        "?text=" +
        encodeURIComponent(qrText) +
        "&size=" +
        size +
        "&margin=2" +
        "&ecLevel=M";

    const qrImage =
        document.createElement("img");

    qrImage.src = qrUrl;

    qrImage.alt =
        "YSA Registration QR Code";

    qrImage.className =
        "generated-qr-image";

    qrImage.style.width =
        size + "px";

    qrImage.style.height =
        size + "px";

    qrImage.style.display =
        "block";

    qrImage.style.objectFit =
        "contain";

    element.style.display = "none";

    if (element.parentNode) {

        const existingImage =
            element.parentNode.querySelector(
                ".generated-qr-image"
            );

        if (existingImage) {
            existingImage.remove();
        }

        element.parentNode.appendChild(
            qrImage
        );
    }
}

/* Badge QR */
generateQR(tagQr, 111);

/* Success-page QR */
generateQR(successQr, 140);

console.log("QR CODE PROCESS COMPLETE.");


/* -------------------------------------------------
   SUCCESS PAGE QR
   ----------
          /* ---------------------------------------------
             GENERATE CONFERENCE TAG
             --------------------------------------------- */

          renderConferenceTag();


          /* ---------------------------------------------
             HIDE REGISTRATION
             --------------------------------------------- */

          const registerSection =
            document.getElementById(
              "register"
            );

          if (registerSection) {
            registerSection.classList.add(
              "hidden"
            );
          }


          /* ---------------------------------------------
             SHOW SUCCESS
             --------------------------------------------- */

          if (successSection) {

            successSection.classList.remove(
              "hidden"
            );

            successSection.scrollIntoView({
              behavior: "smooth",
              block: "start"
            });
          }


          showMessage(
            "Registration completed successfully!",
            "success"
          );


        } catch (error) {

          console.error(
            "REGISTRATION ERROR:",
            error
          );


          /* ---------------------------------------------
             IMPORTANT ERROR MESSAGE
             --------------------------------------------- */

          showMessage(
            error.message ||
            "Your registration could not be completed.",
            "error"
          );


          alert(
            error.message ||
            "Your registration could not be completed."
          );


        } finally {

          if (submitButton) {

            submitButton.disabled = false;

            submitButton.textContent =
              "SUBMIT REGISTRATION";
          }

        }

      }
    );
  }


  /* =========================================================
     RENDER CONFERENCE TAG
     ========================================================= */

  async function renderConferenceTag() {

    if (!currentRegistration) {
      return;
    }


    const registration =
      currentRegistration;


    const displayName =
      registration.preferred_name
        ? registration.preferred_name
        : registration.full_name;


    /* ---------------------------------------------
       NAME
       --------------------------------------------- */

    if (tagName) {

      tagName.textContent =
        displayName || "";
    }


    /* ---------------------------------------------
       WARD / BRANCH
       --------------------------------------------- */

    if (tagWard) {

      tagWard.textContent =
        registration.branch_ward || "";
    }


    /* ---------------------------------------------
       STAKE
       --------------------------------------------- */

    if (tagStake) {

      tagStake.textContent =
        registration.stake || "";
    }


    /* ---------------------------------------------
       SHIRT
       --------------------------------------------- */

    if (tagShirt) {

      tagShirt.textContent =
        registration.shirt || "Not specified";
    }


    /* ---------------------------------------------
       REGISTRATION NUMBER
       --------------------------------------------- */

    if (tagReg) {

      tagReg.textContent =
        registration.registration_number || "";
    }


    /* ---------------------------------------------
       PHOTO
       --------------------------------------------- */

    if (tagPhoto) {

      if (registration._photoDataUrl) {

        tagPhoto.src =
          registration._photoDataUrl;

      } else {

        tagPhoto.style.display =
          "none";
      }
    }


    /* ---------------------------------------------
       QR CODE
       --------------------------------------------- */

    const qrText =
`BOTSWANA YSA CONFERENCE 2026
Registration: ${registration.registration_number}
Name: ${registration.full_name}
Ward/Branch: ${registration.branch_ward}
Stake/District: ${registration.stake}`;


    if (
      tagQr &&
      typeof QRCode !== "undefined"
    ) {

      await QRCode.toCanvas(
        tagQr,
        qrText,
        {
          width: 111,
          margin: 1,
          errorCorrectionLevel: "M"
        }
      );
    }
  }


  /* =========================================================
     VIEW TAG
     ========================================================= */

  if (viewTagBtn) {

    viewTagBtn.addEventListener(
      "click",
      () => {

        renderConferenceTag();

        if (tagSection) {

          tagSection.classList.remove(
            "hidden"
          );

          tagSection.scrollIntoView({
            behavior: "smooth",
            block: "start"
          });
        }
      }
    );
  }


  /* =========================================================
     PRINT TAG
     ========================================================= */

  function printTag() {

    if (!currentRegistration) {
      return;
    }

    renderConferenceTag();

    setTimeout(() => {

      window.print();

    }, 300);
  }


  if (printTagBtn) {

    printTagBtn.addEventListener(
      "click",
      printTag
    );
  }


  if (printTagBtn2) {

    printTagBtn2.addEventListener(
      "click",
      printTag
    );
  }


  /* =========================================================
     SMOOTH NAVIGATION
     ========================================================= */

  document
    .querySelectorAll(
      'a[href^="#"]'
    )
    .forEach(link => {

      link.addEventListener(
        "click",
        event => {

          const targetId =
            link.getAttribute("href");

          if (
            !targetId ||
            targetId === "#"
          ) {
            return;
          }

          const target =
            document.querySelector(
              targetId
            );

          if (target) {

            event.preventDefault();

            target.scrollIntoView({
              behavior: "smooth",
              block: "start"
            });
          }
        }
      );
    });


  /* =========================================================
     INITIAL STATE
     ========================================================= */

  console.log(
    "Botswana YSA Conference 2026 registration app loaded."
  );

});