export function marketingPreferenceControl(status: "Active" | "Unsubscribed" | undefined, source?: "Admin" | "Renter" | null) {
  const active = status !== "Unsubscribed";
  return { active, locked: !active && source !== "Admin" };
}
