"use client";

import {
  startTransition,
  useActionState,
  useState
} from "react";

import { Plus, Eye, EyeOff, RefreshCw } from "lucide-react";

import { useFormSuccessEffect } from "@/hooks/use-form-success";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger
} from "@/components/ui/dialog";

import {
  createStaffAccount
} from "@/app/dashboard/settings/actions";

type OfficerOption = {
  id: number;
  name: string;
  office: string;
};

export function CreateStaffDialog({
  officerOptions,
  officerLoadFailed = false
}: {
  officerOptions: OfficerOption[];
  officerLoadFailed?: boolean;
}) {



  const [open, setOpen] = useState(false);
  const [role, setRole] = useState("staff");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [officerId, setOfficerId] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showError, setShowError] = useState(false);

  const [state, formAction, isPending] =
    useActionState(createStaffAccount, null);

  const selectedOfficer = officerOptions.find(
    officer => String(officer.id) === officerId
  );

  const error =
    showError &&
    !isPending &&
    state &&
    "error" in state
      ? state.error
      : "";


  function resetForm() {

    setFullName("");
    setEmail("");

    setRole("staff");
    setOfficerId("");
    setPassword("");
    setShowPassword(false);
    setShowError(false);

  }


  useFormSuccessEffect(
    state,
    "Account created.",
    () => {

      resetForm();
      setOpen(false);

    }
  );


  function generatePassword() {

    const bytes = new Uint8Array(18);

    crypto.getRandomValues(bytes);

    const random = Array.from(bytes)
      .map(value =>
        value.toString(16).padStart(2, "0")
      )
      .join("");

    setPassword("Gso!" + random);
    setShowPassword(true);

  }


  const fieldClass =
    "min-h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm";


  return (

    <Dialog
      open={open}
      onOpenChange={next => {

        if (isPending) return;

        if (!next) {
          resetForm();
        }

        setOpen(next);

      }}
    >

      <DialogTrigger asChild>

        <Button>

          <Plus className="h-4 w-4" />

          Add User

        </Button>

      </DialogTrigger>


      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">

        <DialogHeader>

          <DialogTitle>
            Create User Account
          </DialogTitle>

          <DialogDescription>

            Create a login for authorized municipal
            personnel. Public sign-up is disabled.

          </DialogDescription>

        </DialogHeader>


        <form

          method="post"
          className="space-y-4"
          onSubmit={e => {

            e.preventDefault();

            if (isPending) return;

            const data = new FormData(e.currentTarget);

            setShowError(true);

            startTransition(() => {
              formAction(data);
            });

          }}
        >

          <fieldset
            disabled={isPending}
            className="space-y-4"
          >

            <div className="space-y-2">

              <Label htmlFor="role">
                Role
              </Label>

              <select
                id="role"
                name="role"
                value={role}
                className={fieldClass}
                onChange={e => {

                  setRole(e.target.value);
                  setOfficerId("");

                }}
              >

                <option value="staff">
                  Staff / Property Custodian
                </option>

                <option value="admin">
                  Administrator
                </option>

                <option value="accountable_officer">
                  Accountable Officer
                </option>

              </select>

            </div>


            {role === "accountable_officer" && (

              <div className="space-y-4 rounded-lg border bg-muted/20 p-3">

                <div className="space-y-2">

                  <Label htmlFor="officer_id">
                    Accountable Officer *
                  </Label>

                  <select
                    id="officer_id"
                    name="officer_id"
                    required
                    value={officerId}
                    className={fieldClass}
                    onChange={e =>
                      setOfficerId(e.target.value)
                    }
                  >

                    <option value="">
                      Select registered officer
                    </option>

                    {officerOptions.map(officer => (

                      <option
                        key={officer.id}
                        value={officer.id}
                      >

                        {officer.name}
                        {" - "}
                        {officer.office}

                      </option>

                    ))}

                  </select>

                  {!officerOptions.length && (

                    <p className="text-xs text-destructive">

                      {officerLoadFailed
                        ? "Unable to load officers. Refresh the page."
                        : "No available officers. Register an active officer with an assigned office first."}

                    </p>

                  )}

                </div>


                <div className="space-y-2">

                  <Label>
                    Assigned Department
                  </Label>

                  <Input
                    readOnly
                    value={selectedOfficer?.office ?? ""}
                    placeholder="Automatically assigned"
                    className="bg-muted"
                  />

                </div>

              </div>

            )}


            <div className="space-y-2">

              <Label htmlFor="full_name">
                Full Name
              </Label>

             <Input
    id="full_name"
    name="full_name"
    value={
      role === "accountable_officer"
        ? selectedOfficer?.name ?? ""
        : fullName
    }
    onChange={e => setFullName(e.target.value)}
    readOnly={role === "accountable_officer"}
    required
    maxLength={150}
    placeholder={
      role === "accountable_officer"
        ? "Select an accountable officer"
        : "Enter full name"
    }
    className={
      role === "accountable_officer"
        ? "bg-muted"
        : undefined
    }
    aria-invalid={Boolean(error)}
  />

            </div>


            <div className="space-y-2">

              <Label htmlFor="email">
                Email
              </Label>

              <Input
                id="email"
                name="email"
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                aria-invalid={Boolean(error)}
                autoComplete="off"
                required
              />

            </div>


            <div className="space-y-2">

              <Label htmlFor="password">
                Temporary Password
              </Label>

              <Input
                id="password"
                name="password"
                type={showPassword ? "text" : "password"}
                value={password}
                aria-invalid={Boolean(error)}
                onChange={e =>
                  setPassword(e.target.value)
                }
                autoComplete="new-password"
                minLength={12}
                maxLength={72}
                required
              />

              <div className="flex flex-wrap gap-2">

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={generatePassword}
                >

                  <RefreshCw className="h-4 w-4" />
                  Generate Password

                </Button>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setShowPassword(value => !value)
                  }
                >

                  {showPassword
                    ? <EyeOff className="h-4 w-4" />
                    : <Eye className="h-4 w-4" />}

                  {showPassword ? "Hide" : "Show"}

                </Button>

              </div>

              <p className="text-xs text-muted-foreground">

                Provide the temporary password securely
                to the authorized user.

              </p>

            </div>

          </fieldset>


          {error && (

            <p
              role="alert"
              className="rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive"
            >

              {error}

            </p>

          )}


          <DialogFooter>

            <Button
              type="button"
              variant="outline"
              disabled={isPending}
              onClick={() => {

                resetForm();
                setOpen(false);

              }}
            >

              Cancel

            </Button>

            <Button
              type="submit"
              disabled={
                isPending ||
                (
                  role === "accountable_officer" &&
                  !selectedOfficer
                )
              }
            >

              {isPending
                ? "Creating..."
                : "Create Account"}

            </Button>

          </DialogFooter>

        </form>

      </DialogContent>

    </Dialog>

  );

}
