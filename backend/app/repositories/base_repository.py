"""Base repository providing the Supabase client to all repositories."""


class BaseRepository:
    def __init__(self, client):
        self.client = client
