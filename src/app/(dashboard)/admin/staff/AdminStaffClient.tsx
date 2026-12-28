"use client";

import * as React from "react";
import { KeyRound, Loader2, MailPlus, Pencil, Power, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useToast } from "@/components/ui/toast";
import type { UserRole } from "@/db/schema/auth";

interface StaffAccount {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: UserRole;
  banned: boolean;
  createdAt: string;
}

export function AdminStaffClient({
  initialStaff,
}: {
  initialStaff: StaffAccount[];
}) {
  const { toast } = useToast();
  const [staff, setStaff] = React.useState(initialStaff);
  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [role, setRole] = React.useState<"doctor" | "receptionist" | "admin">(
    "doctor"
  );
  const [saving, setSaving] = React.useState(false);
  const [editTarget, setEditTarget] = React.useState<StaffAccount | null>(null);
  const [editName, setEditName] = React.useState("");
  const [editPhone, setEditPhone] = React.useState("");
  const [editRole, setEditRole] = React.useState<
    "doctor" | "receptionist" | "admin"
  >("doctor");
  const [accountAction, setAccountAction] = React.useState<{
    id: string;
    action: "edit" | "status" | "password";
  } | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);

    try {
      const response = await fetch("/api/admin/staff", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          phone: phone || undefined,
          role,
        }),
      });
      const result: {
        staff?: Omit<StaffAccount, "createdAt"> & {
          createdAt: string | Date;
        };
        error?: string;
      } = await response.json();
      const createdStaff = result.staff;

      if (!response.ok || !createdStaff) {
        throw new Error(result.error ?? "Could not create the staff account.");
      }

      setStaff((current) =>
        [
          ...current,
          {
            ...createdStaff,
            banned: false,
            createdAt: new Date(createdStaff.createdAt).toISOString(),
          },
        ].sort((a, b) => a.name.localeCompare(b.name))
      );
      setName("");
      setEmail("");
      setPhone("");
      setRole("doctor");
      toast({
        title: "Account created",
        description: `A password setup email was sent to ${createdStaff.email}.`,
        variant: "success",
      });
    } catch (error: unknown) {
      toast({
        title: "Account creation failed",
        description:
          error instanceof Error
            ? error.message
            : "Could not create the staff account.",
        variant: "error",
      });
    } finally {
      setSaving(false);
    }
  }

  function openEdit(account: StaffAccount) {
    setEditTarget(account);
    setEditName(account.name);
    setEditPhone(account.phone ?? "");
    if (
      account.role === "doctor" ||
      account.role === "receptionist" ||
      account.role === "admin"
    ) {
      setEditRole(account.role);
    }
  }

  async function handleEdit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editTarget) return;

    setAccountAction({ id: editTarget.id, action: "edit" });
    try {
      const response = await fetch(`/api/admin/staff/${editTarget.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editName,
          phone: editPhone.trim() || null,
          role: editRole,
        }),
      });
      const result: { staff?: StaffAccount; error?: string } =
        await response.json();
      const updatedStaff = result.staff;

      if (!response.ok || !updatedStaff) {
        throw new Error(result.error ?? "Could not update the staff account.");
      }

      setStaff((current) =>
        current
          .map((account) =>
            account.id === updatedStaff.id ? updatedStaff : account
          )
          .sort((a, b) => a.name.localeCompare(b.name))
      );
      setEditTarget(null);
      toast({
        title: "Staff account updated",
        description: "The account changes have been saved.",
        variant: "success",
      });
    } catch (error: unknown) {
      toast({
        title: "Update failed",
        description:
          error instanceof Error
            ? error.message
            : "Could not update the staff account.",
        variant: "error",
      });
    } finally {
      setAccountAction(null);
    }
  }

  async function handleAccessChange(account: StaffAccount) {
    setAccountAction({ id: account.id, action: "status" });
    try {
      const response = await fetch(`/api/admin/staff/${account.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ active: account.banned }),
      });
      const result: { staff?: StaffAccount; error?: string } =
        await response.json();
      const updatedStaff = result.staff;

      if (!response.ok || !updatedStaff) {
        throw new Error(result.error ?? "Could not change account access.");
      }

      setStaff((current) =>
        current.map((item) =>
          item.id === updatedStaff.id ? updatedStaff : item
        )
      );
      toast({
        title: account.banned ? "Account reactivated" : "Account deactivated",
        description: account.banned
          ? "The staff member can sign in again."
          : "Sign-in access was revoked. Account and clinical records are retained.",
        variant: "success",
      });
    } catch (error: unknown) {
      toast({
        title: "Access update failed",
        description:
          error instanceof Error
            ? error.message
            : "Could not change account access.",
        variant: "error",
      });
    } finally {
      setAccountAction(null);
    }
  }

  async function handlePasswordLink(account: StaffAccount) {
    setAccountAction({ id: account.id, action: "password" });
    try {
      const response = await fetch(
        `/api/admin/staff/${account.id}/password-reset`,
        { method: "POST" }
      );
      const result: { error?: string } = await response.json();

      if (!response.ok) {
        throw new Error(result.error ?? "Could not send the password link.");
      }

      toast({
        title: "Password link sent",
        description: `A secure password link was sent to ${account.email}.`,
        variant: "success",
      });
    } catch (error: unknown) {
      toast({
        title: "Could not send password link",
        description:
          error instanceof Error
            ? error.message
            : "Could not send the password link.",
        variant: "error",
      });
    } finally {
      setAccountAction(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-primary">
          <Users className="size-5" />
        </div>
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Staff accounts
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Create accounts for hospital staff. Each person receives an email
            with a secure link to set their own password. You can update
            accounts or suspend access while retaining their records.
          </p>
        </div>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
        <Card>
          <CardHeader>
            <CardTitle>Issue an account</CardTitle>
            <CardDescription>
              Staff accounts are managed by administrators and cannot be
              self-registered.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="staff-name">Full name</Label>
                <Input
                  id="staff-name"
                  autoComplete="name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  maxLength={100}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="staff-email">Work email</Label>
                <Input
                  id="staff-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  maxLength={254}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="staff-phone">Phone number (optional)</Label>
                <Input
                  id="staff-phone"
                  type="tel"
                  autoComplete="tel"
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                  maxLength={40}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="staff-role">Role</Label>
                <Select
                  value={role}
                  onValueChange={(value) => {
                    if (
                      value === "doctor" ||
                      value === "receptionist" ||
                      value === "admin"
                    ) {
                      setRole(value);
                    }
                  }}
                >
                  <SelectTrigger id="staff-role">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="doctor">Doctor</SelectItem>
                    <SelectItem value="receptionist">Receptionist</SelectItem>
                    <SelectItem value="admin">Administrator</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {role === "admin" && (
                <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-900">
                  Administrators can create accounts and manage hospital
                  settings. Assign this role only to trusted staff.
                </p>
              )}
              <Button type="submit" className="w-full" disabled={saving}>
                {saving ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <MailPlus className="size-4" />
                )}
                {saving ? "Creating account..." : "Create account & send setup link"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Hospital staff ({staff.length})</CardTitle>
            <CardDescription>
              Staff sign in through the staff portal with their assigned role.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {staff.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border px-5 py-10 text-center">
                <p className="text-sm font-medium text-slate-800">
                  No staff accounts yet
                </p>
                <p className="mt-1 text-sm text-slate-500">
                  Create the first account using the form.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Staff member</TableHead>
                      <TableHead>Role</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Phone</TableHead>
                      <TableHead>Added</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {staff.map((account) => {
                      const isBusy = accountAction !== null;
                      const isProcessingAccount =
                        accountAction?.id === account.id;
                      return (
                        <TableRow key={account.id}>
                          <TableCell>
                            <div className="font-medium text-slate-900">
                              {account.name}
                            </div>
                            <div className="text-xs text-slate-500">
                              {account.email}
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge variant="info" className="capitalize">
                              {account.role}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant={account.banned ? "warning" : "success"}
                            >
                              {account.banned ? "Suspended" : "Active"}
                            </Badge>
                          </TableCell>
                          <TableCell>{account.phone || "—"}</TableCell>
                          <TableCell>
                            {new Date(account.createdAt).toLocaleDateString()}
                          </TableCell>
                          <TableCell>
                            <div className="flex justify-end gap-1.5">
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => openEdit(account)}
                                disabled={isBusy}
                              >
                                <Pencil className="size-3.5" />
                                Edit
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => void handlePasswordLink(account)}
                                disabled={isBusy}
                                aria-label={`Send password link to ${account.name}`}
                              >
                                {isProcessingAccount &&
                                accountAction?.action === "password" ? (
                                  <Loader2 className="size-3.5 animate-spin" />
                                ) : (
                                  <KeyRound className="size-3.5" />
                                )}
                                Password link
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant={account.banned ? "outline" : "destructive"}
                                onClick={() => void handleAccessChange(account)}
                                disabled={isBusy}
                              >
                                {isProcessingAccount &&
                                accountAction?.action === "status" ? (
                                  <Loader2 className="size-3.5 animate-spin" />
                                ) : (
                                  <Power className="size-3.5" />
                                )}
                                {account.banned ? "Restore" : "Suspend"}
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Dialog
        open={Boolean(editTarget)}
        onOpenChange={(open) => {
          if (!open && accountAction?.action !== "edit") setEditTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit staff account</DialogTitle>
            <DialogDescription>
              Update the staff member’s name, phone, or access role. Their email
              address cannot be changed here.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleEdit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="edit-staff-name">Full name</Label>
              <Input
                id="edit-staff-name"
                value={editName}
                onChange={(event) => setEditName(event.target.value)}
                maxLength={100}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-staff-phone">Phone number</Label>
              <Input
                id="edit-staff-phone"
                type="tel"
                value={editPhone}
                onChange={(event) => setEditPhone(event.target.value)}
                maxLength={40}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-staff-role">Role</Label>
              <Select
                value={editRole}
                onValueChange={(value) => {
                  if (
                    value === "doctor" ||
                    value === "receptionist" ||
                    value === "admin"
                  ) {
                    setEditRole(value);
                  }
                }}
              >
                <SelectTrigger id="edit-staff-role">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="doctor">Doctor</SelectItem>
                  <SelectItem value="receptionist">Receptionist</SelectItem>
                  <SelectItem value="admin">Administrator</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {editRole === "admin" && (
              <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-900">
                Administrators have access to staff accounts and hospital
                settings. Assign this role only to trusted staff.
              </p>
            )}
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditTarget(null)}
                disabled={accountAction?.action === "edit"}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={accountAction?.action === "edit"}
              >
                {accountAction?.action === "edit" && (
                  <Loader2 className="size-4 animate-spin" />
                )}
                Save changes
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
