"use client";

import { useServerQuery, useServerFn, useMutation, useQueryClient } from "@/lib/legacy-api-compat";
import { useState } from "react";
import { Search } from "lucide-react";
import { toast } from "sonner";
import { listAppUsers, setUserRole, setUserStatus } from "@/files/admin.functions";
import PageHeader from "@/components/shared/PageHeader";
import LoadingBlock from "@/components/shared/LoadingBlock";
import StatusBadge from "@/components/shared/StatusBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatDate } from "@/lib/format";

export default function UsersPage() {
  const [term, setTerm] = useState("");
  const [query, setQuery] = useState("");
  const { data, isLoading } = useServerQuery(listAppUsers, ["admin-users", query], { q: query });
  const role = useServerFn(setUserRole);
  const status = useServerFn(setUserStatus);
  const queryClient = useQueryClient();

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["admin-users"] });

  const roleMutation = useMutation({
    mutationFn: (payload) => role({ data: payload }),
    onSuccess: () => { toast.success("Role updated."); refresh(); },
    onError: (error) => toast.error(error?.message || "The role could not be changed."),
  });

  const statusMutation = useMutation({
    mutationFn: (payload) => status({ data: payload }),
    onSuccess: () => { toast.success("Account status updated."); refresh(); },
    onError: (error) => toast.error(error?.message || "The account status could not be changed."),
  });

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Administration"
        title="Users"
        description="Roles decide access to instructor and administrative surfaces. Instructor privileges are granted only through a verified application."
      />

      <form
        onSubmit={(event) => { event.preventDefault(); setQuery(term); }}
        className="flex max-w-md items-center gap-2 rounded-xl border border-border/80 bg-card p-1.5"
      >
        <span className="pl-2 text-muted-foreground"><Search className="h-4 w-4" /></span>
        <Input value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Search by name or email" className="border-0 bg-transparent shadow-none focus-visible:ring-0" />
        <Button type="submit" size="sm">Search</Button>
      </form>

      {isLoading ? (
        <LoadingBlock label="Loading users" />
      ) : (
        <div className="overflow-hidden rounded-xl border border-border/80">
          <table className="w-full text-sm">
            <thead className="bg-secondary/60 text-left text-xs uppercase tracking-[0.1em] text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-semibold">User</th>
                <th className="px-4 py-3 font-semibold">Joined</th>
                <th className="px-4 py-3 font-semibold">Role</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Account</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70 bg-card">
              {(data || []).map((user) => (
                <tr key={user.id}>
                  <td className="px-4 py-3">
                    <p className="font-medium">{user.full_name}</p>
                    <p className="text-xs text-muted-foreground">{user.email}</p>
                    {user.is_instructor && <span className="text-[10px] font-semibold uppercase text-emerald-600">Instructor</span>}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{formatDate(user.created_date)}</td>
                  <td className="px-4 py-3">
                    <Select
                      value={user.role}
                      onValueChange={(value) => roleMutation.mutate({ userId: user.id, role: value })}
                    >
                      <SelectTrigger className="h-8 w-28"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="user">User</SelectItem>
                        <SelectItem value="admin">Admin</SelectItem>
                      </SelectContent>
                    </Select>
                  </td>
                  <td className="px-4 py-3"><StatusBadge status={user.account_status} /></td>
                  <td className="px-4 py-3">
                    <div className="flex gap-1.5">
                      {user.account_status === "active" ? (
                        <Button size="sm" variant="outline" onClick={() => statusMutation.mutate({ userId: user.id, status: "suspended" })}>
                          Suspend
                        </Button>
                      ) : (
                        <Button size="sm" variant="outline" onClick={() => statusMutation.mutate({ userId: user.id, status: "active" })}>
                          Reactivate
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}