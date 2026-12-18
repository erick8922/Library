import { useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ApiError, membersApi } from "../api";
import FormField from "../components/FormField";
import { ErrorBox, Loading } from "../components/StateViews";
import { useToast } from "../components/Toast";
import { useAsync } from "../hooks/useAsync";
import type { FieldErrors, Member, MemberInput } from "../types";

interface Values {
  name: string;
  student_id: string;
  contact: string;
}

// Parehong rule ng server, para makita agad ng user ang mali
function validate(values: Values): FieldErrors {
  const errors: FieldErrors = {};
  const name = values.name.trim().replace(/\s+/g, " ");
  const studentId = values.student_id.trim().toUpperCase();
  const contact = values.contact.trim();

  if (!name) errors.name = "Please type the member's full name.";
  else if (name.length < 2) errors.name = "The name is too short.";
  else if (name.length > 100) errors.name = "The name is too long (maximum 100 letters).";
  else if (!/^\p{L}[\p{L}\s.'-]*$/u.test(name))
    errors.name =
      "The name must start with a letter and can only have letters, spaces, and . ' -";

  if (!studentId) errors.student_id = "Please type the student ID.";
  else if (!/^[A-Z0-9-]{4,20}$/.test(studentId))
    errors.student_id =
      "The student ID needs 4 to 20 letters, numbers, or dashes. Example: 2026-0001";

  if (!contact) errors.contact = "Please type the mobile number.";
  else if (!/^09\d{9}$/.test(contact))
    errors.contact =
      "The mobile number must be 11 digits and start with 09, like 09171234567.";

  return errors;
}

function MemberFormFields({ member }: { member: Member | null }) {
  const navigate = useNavigate();
  const toast = useToast();

  const [name, setName] = useState(member?.name ?? "");
  const [studentId, setStudentId] = useState(member?.student_id ?? "");
  const [contact, setContact] = useState(member?.contact ?? "");
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [submitted, setSubmitted] = useState(false);
  const [serverErrors, setServerErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const clientErrors = validate({ name, student_id: studentId, contact });

  function touch(field: string) {
    setTouched((prev) => ({ ...prev, [field]: true }));
  }

  function clearServerError(field: string) {
    if (!serverErrors[field]) return;
    const next = { ...serverErrors };
    delete next[field];
    setServerErrors(next);
  }

  function errorFor(field: string): string | undefined {
    if (serverErrors[field]) return serverErrors[field];
    return touched[field] || submitted ? clientErrors[field] : undefined;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitted(true);
    setFormError("");

    if (Object.keys(clientErrors).length > 0) {
      setFormError("Please fix the fields marked in red, then try again.");
      return;
    }

    const input: MemberInput = {
      name: name.trim().replace(/\s+/g, " "),
      student_id: studentId.trim().toUpperCase(),
      contact: contact.trim(),
    };

    setSaving(true);
    try {
      const saved = member
        ? await membersApi.update(member.id, input)
        : await membersApi.create(input);
      toast.success(member ? "Your changes were saved." : `${saved.name} was added.`);
      navigate(`/members/${saved.id}`);
    } catch (err) {
      if (err instanceof ApiError) {
        setServerErrors(err.fields);
        setFormError(err.message);
      } else {
        setFormError("Something went wrong. Please try again.");
      }
    } finally {
      setSaving(false);
    }
  }

  const backTo = member ? `/members/${member.id}` : "/members";

  return (
    <div>
      <p>
        <Link to={backTo}>← Back</Link>
      </p>
      <h1>{member ? "Edit member" : "Add a new member"}</h1>
      <p className="muted">Fields marked with * are required.</p>

      <form className="card form-card" onSubmit={handleSubmit} noValidate>
        {formError && (
          <div className="banner banner-error" role="alert">
            {formError}
          </div>
        )}

        <FormField
          label="Full name"
          htmlFor="name"
          required
          hint="Example: Juan Dela Cruz. Letters only."
          error={errorFor("name")}
        >
          <input
            id="name"
            type="text"
            value={name}
            maxLength={100}
            autoComplete="off"
            autoFocus={!member}
            className={errorFor("name") ? "invalid" : ""}
            aria-invalid={errorFor("name") ? true : undefined}
            onChange={(event) => {
              // Hindi tinatanggap ang numero at simbolo sa pangalan
              setName(event.target.value.replace(/[^\p{L}\s.'-]/gu, ""));
              clearServerError("name");
            }}
            onBlur={() => touch("name")}
          />
        </FormField>

        <FormField
          label="Student ID"
          htmlFor="student_id"
          required
          hint="Example: 2026-0001"
          error={errorFor("student_id")}
        >
          <input
            id="student_id"
            type="text"
            value={studentId}
            maxLength={20}
            autoComplete="off"
            className={errorFor("student_id") ? "invalid" : ""}
            aria-invalid={errorFor("student_id") ? true : undefined}
            onChange={(event) => {
              setStudentId(
                event.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, "")
              );
              clearServerError("student_id");
            }}
            onBlur={() => touch("student_id")}
          />
        </FormField>

        <FormField
          label="Mobile number"
          htmlFor="contact"
          required
          hint={`Example: 09171234567 · ${contact.length} of 11 digits typed`}
          error={errorFor("contact")}
        >
          <input
            id="contact"
            type="tel"
            inputMode="numeric"
            value={contact}
            maxLength={11}
            autoComplete="off"
            className={errorFor("contact") ? "invalid" : ""}
            aria-invalid={errorFor("contact") ? true : undefined}
            onChange={(event) => {
              // Numero lang ang tinatanggap
              setContact(event.target.value.replace(/\D/g, ""));
              clearServerError("contact");
            }}
            onBlur={() => touch("contact")}
          />
        </FormField>

        <div className="form-actions">
          <button type="submit" className="btn" disabled={saving}>
            {saving ? "Saving..." : member ? "Save changes" : "Add member"}
          </button>
          <Link to={backTo} className="btn btn-secondary">
            Cancel
          </Link>
        </div>
      </form>
    </div>
  );
}

export default function MemberForm() {
  const { id } = useParams();
  const isEdit = id !== undefined;
  const memberId = Number(id);

  const existing = useAsync<Member | null>(
    () => (isEdit ? membersApi.get(memberId) : Promise.resolve(null)),
    `member-form-${id ?? "new"}`
  );

  if (!isEdit) return <MemberFormFields member={null} />;

  if (existing.error) {
    return (
      <ErrorBox
        message={existing.error}
        onRetry={existing.reload}
        backTo="/members"
        backLabel="Back to members"
      />
    );
  }
  if (!existing.data) return <Loading />;

  return <MemberFormFields key={existing.data.id} member={existing.data} />;
}