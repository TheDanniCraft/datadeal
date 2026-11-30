"use client";

import { createContext, useContext, type ReactNode } from "react";

const Staff = createContext(false);

/** Tells the account navigation whether the signed-in user is a moderator or admin. */
export function StaffProvider({
  staff,
  children,
}: {
  staff: boolean;
  children: ReactNode;
}) {
  return <Staff.Provider value={staff}>{children}</Staff.Provider>;
}

/** Whether the signed-in user is a moderator or admin. */
export function useStaff() {
  return useContext(Staff);
}
