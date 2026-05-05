import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";
import { Resend } from "resend";
import dotenv from "dotenv";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null;

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API Routes
  app.post("/api/verify/send-otp", async (req, res) => {
    const { email, code, userName } = req.body;

    if (!email || !code) {
      return res.status(400).json({ error: "Missing identity parameters" });
    }

    if (!resend) {
      console.warn("[WARN] RESEND_API_KEY missing. Falling back to console simulation.");
      console.log(`[SIMULATION] Verification Code for ${email}: ${code}`);
      return res.json({ 
        success: true, 
        simulated: true,
        message: "Email simulated in development mode. Set RESEND_API_KEY for real dispatch." 
      });
    }

    try {
      const { data, error } = await resend.emails.send({
        from: 'onboarding@resend.dev', // Simplified from address for maximum compatibility
        to: [email],
        subject: 'Terminal Identity Handshake',
        html: `
          <div style="font-family: 'JetBrains Mono', monospace; background: #0f172a; color: #f8fafc; padding: 40px; border-radius: 20px; border: 1px solid #1e293b;">
            <div style="color: #4f46e5; font-size: 10px; text-transform: uppercase; letter-spacing: 0.3em; font-weight: 900; margin-bottom: 20px;">Identity Security Protocol</div>
            <h1 style="color: #fff; font-size: 24px; font-weight: 900; margin: 0 0 10px 0; text-transform: uppercase; font-style: italic;">Identity Verification Required</h1>
            <p style="color: #94a3b8; font-size: 14px; line-height: 1.6;">Hello ${userName || 'User'},</p>
            <p style="color: #94a3b8; font-size: 14px; line-height: 1.6;">A security handshake has been initiated for your communication node. Use the cryptographic sequence below to verify your identity.</p>
            
            <div style="background: #1e293b; padding: 30px; border-radius: 15px; text-align: center; margin: 30px 0; border: 1px dashed #334155;">
              <div style="color: #4f46e5; font-size: 48px; font-weight: 900; letter-spacing: 0.2em; text-shadow: 0 0 20px rgba(79, 70, 229, 0.3);">${code}</div>
              <div style="color: #64748b; font-size: 10px; text-transform: uppercase; letter-spacing: 0.1em; margin-top: 10px;">Security sequence expires in 10 minutes</div>
            </div>

            <p style="color: #64748b; font-size: 12px; font-style: italic;">If you did not initiate this handshake, please terminate all sessions immediately.</p>
          </div>
        `,
      });

      if (error) {
        console.error("[ERROR] Resend failure:", JSON.stringify(error, null, 2));
        
        let errorMessage = "Transmission protocol failed";
        if ((error as any).name === 'validation_error') {
          errorMessage = "Verification blocked: Identity node (email) not authorized in test environment";
        }

        return res.status(500).json({ 
          error: errorMessage, 
          details: error 
        });
      }

      res.json({ success: true, message: "Handshake transmitted successfully" });
    } catch (err: any) {
      console.error("[CRITICAL] Email dispatch crash:", err);
      res.status(500).json({ 
        error: "System failure during transmission",
        details: err.message
      });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
