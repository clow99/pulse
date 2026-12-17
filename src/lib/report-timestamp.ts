import { Prisma } from '@prisma/client';

// Prisma stores UTC wall time in TIMESTAMP(3), but binds raw Date parameters
// as timestamptz. Convert the bounds, keeping the indexed column untouched.
export function reportTimestamp(date: Date) {
  return Prisma.sql`(${date}::timestamptz AT TIME ZONE 'UTC')`;
}
