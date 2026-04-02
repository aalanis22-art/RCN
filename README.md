# Firebase Studio

This is a NextJS starter in Firebase Studio.

To get started, take a look at src/app/page.tsx.

## Setting Up an Admin User

To grant a user administrative privileges, you need to set a custom claim on their Firebase Authentication account.

1.  **Find the User's UID**: Go to the Firebase Console, select your project, go to the "Authentication" section, and find the UID for the user you want to make an admin.

2.  **Install Dependencies**: Open your terminal in the project root and run:
    ```bash
    npm install firebase-admin
    ```

3.  **Set Up Authentication**: Make sure you are authenticated with Google Cloud. If you have `gcloud` installed, run:
    ```bash
    gcloud auth application-default login
    ```

4.  **Run the Script**: Execute the `set-admin-claim.js` script, replacing `'YOUR_ADMIN_UID_HERE'` with the actual UID from step 1:
    ```bash
    node set-admin-claim.js 'YOUR_ADMIN_UID_HERE'
    ```

After running the script, the user will have admin rights the next time they log in.
