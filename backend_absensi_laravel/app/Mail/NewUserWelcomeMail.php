<?php

namespace App\Mail;

use App\Models\User;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class NewUserWelcomeMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(
        public User $user,
        public string $plainPassword,
        public string $loginUrl,
        public bool $isReset = false
    ) {}

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: $this->isReset
                ? 'Pemberitahuan Reset Password Akun Presensi'
                : 'Selamat Datang di Sistem Absensi - Kredensial Akun Anda',
        );
    }

    public function content(): Content
    {
        return new Content(
            view: 'emails.welcome_user',
        );
    }

    public function attachments(): array
    {
        return [];
    }
}
