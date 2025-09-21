'use server';

import { z } from "zod";
import postgres from "postgres";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { signIn, signOut } from "@/auth";

const sql = postgres(process.env.POSTGRES_URL!);

const InvoiceFormSchema = z.object({
    id: z.string(),
    customerId: z.string({invalid_type_error: "Please Select a Customer."}),
    amount: z.coerce.number().gt(0, {message: "Please Provide an Amount greater than $0."}),
    status: z.enum(["paid", "pending"], { invalid_type_error: "Please Choose a Status." }),
    date: z.string()
});
const CreateInvoice = InvoiceFormSchema.omit({id: true, date: true});
const UpdateInvoice = InvoiceFormSchema.omit({ id: true, date: true });


export type State = {
    errors?: {
        customerId?: string[];
        amount?: string[];
        status?: string[];
    },
    message?: string | null
}

export async function createInvoice(prevState: State, createData: FormData) {
    const rawFormData = {
        customerId: createData.get("customerId"),
        amount: createData.get("amount"),
        status: createData.get("status")
    }

    const validatedFields = CreateInvoice.safeParse(rawFormData);

    if (!validatedFields.success) {
        return {
            errors: validatedFields.error?.flatten().fieldErrors,
            message: "Invalid Fields. Failed to Create Invoice."
        }
    }

    const { customerId, amount, status } = validatedFields.data;

    const amountInCents = amount * 100;
    const date = new Date().toISOString().split("T")[0];

    try {
        await sql`
        INSERT INTO invoices (customer_id, amount, status, date)
        VALUES (${customerId}, ${amountInCents}, ${status}, ${date})
        `;
    } catch (err) {
        console.error(`Error creating invoice ${err}`);
        return {
            message: "Database Error: Failed to Create Invoice."
        }
    }
  
    revalidatePath("/dashboard/invoices");
    redirect("/dashboard/invoices");
}

export async function updateInvoice(id: string, prevState: State, updateData: FormData) {
    const rawFormData = {
        customerId: updateData.get("customerId"),
        amount: updateData.get("amount"),
        status: updateData.get("status")
    };

    const validatedFields = UpdateInvoice.safeParse(rawFormData);
    if (!validatedFields.success) {
        return {
            errors: validatedFields.error.flatten().fieldErrors,
            message: "Invalid Fields. Failed to Update Invoice."
        };
    }

    const { customerId, amount, status } = validatedFields.data;
    const amountInCents = amount * 100;

    try {
        await sql`
        UPDATE invoices
        SET customer_id = ${customerId}, amount = ${amountInCents}, status = ${status}
        WHERE id = ${id}
        `;
    } catch (err) {
        console.error(`Error updating the invoice ${err}`);
    }
    
    revalidatePath("/dashboard/invoices");
    redirect("/dashboard/invoices");
}

export async function deleteInvoice(id: string) {
    try {
        await sql`DELETE FROM invoices WHERE id = ${id}`;
        revalidatePath("/dashboard/invoices");
    } catch (err) {
        console.error(`Error deleting the invoice ${err}`);
    }
    
}

export async function authenticate(
    prevState: string | undefined,
    formData: FormData
) {
    try {
        const email = formData.get('email') as string;
        const password = formData.get('password') as string;
        const redirectTo = formData.get('redirectTo') as string || '/dashboard';
        
        // Use signIn without redirect to avoid dynamic API issues
        const result = await signIn("credentials", {
            email,
            password,
            redirect: false,
        });
        
        // If authentication is successful, manually redirect
        if (result?.error) {
            return 'Invalid credentials.';
        }
        
        // Manual redirect after successful authentication
        redirect(redirectTo);
        
    } catch (error: any) {
        console.error(`Error authenticating user ${error}`);
        // Handle NextAuth redirect errors (these are expected)
        if (error?.message === 'NEXT_REDIRECT') {
            throw error; // Re-throw redirect errors so Next.js can handle them
        }
        // In NextAuth v5, check for specific error types
        if (error?.type === 'CredentialsSignin') {
            return 'Invalid credentials.';
        }
        // Handle other authentication errors
        return 'Something went wrong.';
    }
}

export async function handleSignOut() {
    try {
        // Use signOut without redirect to avoid dynamic API issues
        await signOut({ redirect: false });
        // Manual redirect after successful sign out
        redirect('/');
    } catch (error: any) {
        console.error(`Error signing out user ${error}`);
        // Handle NextAuth redirect errors (these are expected)
        if (error?.message === 'NEXT_REDIRECT') {
            throw error; // Re-throw redirect errors so Next.js can handle them
        }
        // For other errors, still redirect to home
        redirect('/');
    }
}