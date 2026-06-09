import { createClient } from '@supabase/supabase-js'

const supabaseUrl = 'https://ffanlgojuwurwjeamfic.supabase.co'
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZmYW5sZ29qdXd1cndqZWFtZmljIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODA5MTk3OTEsImV4cCI6MjA5NjQ5NTc5MX0.mZXpieENFzynXiZwoebp4-M0-ZZHe0k70XqUf9R6i9E'

export const supabase = createClient(supabaseUrl, supabaseKey)