import { useState, useEffect, FC, FormEvent, ChangeEvent } from "react";
import { supabase } from './supabaseClient';

// --- Material-UI Imports ---
import {
  Container,
  Typography,
  Button,
  CircularProgress,
  Fab,
  Card,
  CardHeader,
  CardContent,
  IconButton,
  TextField,
  Box,
  Stack,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
} from "@mui/material";
import Grid from '@mui/material/Grid'; 
import AddIcon from "@mui/icons-material/Add";
import DeleteIcon from "@mui/icons-material/Delete";

// --- Definición de Tipos ---

/**
 * Represents the structure of a session note saved in the database.
 */
interface Note {
  id: number;
  client_name: string;
  session_date: string;
  duration: number;
  note: string;
}

/**
 * Represents a new note that has not yet been saved (it has no id).
 */
type NewNote = Omit<Note, 'id'>;

/**
 * Props para el componente NoteItem.
 */
interface NoteItemProps {
  note: Note;
  onDelete: (id: number) => void | Promise<void>;
}

/**
 * Props para el componente NoteForm.
 */
interface NoteFormProps {
  open: boolean;
  onSave: (note: NewNote) => void;
  onCancel: () => void;
}

/**
 * Structure of the validation function's response.
 */
interface ValidationResponse {
  valid: boolean;
  error?: string;
}

function App() {
  const [notes, setNotes] = useState<Note[]>([]);
  // State to control the view (show list or creation form)
  const [isCreating, setIsCreating] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);

  // Load notes from Supabase when the component mounts
  useEffect(() => {
    getNotes();
  }, []);

  async function getNotes() {
    setLoading(true);
    const { data, error } = await supabase
      .from('session_notes')
      .select('*')
      .order('session_date', { ascending: false });

    if (error) {
      console.error('Error fetching notes:', error);
    } else {
      setNotes(data as Note[]);
    }
    setLoading(false);
  }

  const addNote = async (note: NewNote) => {
    // 1. Invoke the Edge Function to validate the note
    const { data: validationResult, error: validationError } = await supabase.functions.invoke<ValidationResponse>(
      'validate-session-note',
      { body: note }
    );

    if (validationError) {
      console.error('Error calling validation function:', validationError.message);
      alert('An error occurred while validating the note. Please try again.');
      return;
    }

    // 2. If validation is not successful, show the error and stop
    if (!validationResult?.valid) {
      alert(`Validation error: ${validationResult?.error || 'Unknown error'}`);
    } else {
      // 3. If validation is successful, insert the note into the database
      const { error: insertError } = await supabase.from('session_notes').insert(note);
      if (insertError) {
        console.error('Error adding note:', insertError);
      }
      await getNotes(); // Reload notes
      setIsCreating(false); // Go back to the list
    }
  };

  const deleteNote = async (id: number) => {
    const { error } = await supabase.from('session_notes').delete().eq('id', id);
    if (error) {
      console.error('Error deleting note:', error);
    } else {
      setNotes(notes.filter(note => note.id !== id));
    }
  };

  return (
    <Container maxWidth="lg" sx={{ mt: 4, mb: 4 }}>
      <Typography variant="h3" component="h1" gutterBottom>
        My Notes
      </Typography>
      {loading ? (
        <Box sx={{ display: "flex", justifyContent: "center", mt: 4 }}>
          <CircularProgress />
        </Box>
      ) : (
        <Grid container spacing={3}>
          {notes.length > 0 ? (
            notes.map((note) => (
              <Grid>
                <NoteItem note={note} onDelete={deleteNote} />
              </Grid>
            ))
          ) : (
            <Typography sx={{ ml: 3, mt: 2 }}>
              There aren't any notes, create one!
            </Typography>
          )}
        </Grid>
      )}
      <Fab color="primary" aria-label="add" sx={{ position: 'fixed', bottom: 16, right: 16 }} onClick={() => setIsCreating(true)}>
        <AddIcon />
      </Fab>
      <NoteForm
        open={isCreating}
        onSave={addNote}
        onCancel={() => setIsCreating(false)}
      />
    </Container>
  );
}

const NoteItem: FC<NoteItemProps> = ({ note, onDelete }) => {
  const [openConfirmDialog, setOpenConfirmDialog] = useState(false);

  const truncatedContent = note.note && note.note.length > 100
    ? `${note.note.substring(0, 100)}...`
    : note.note;

  const handleOpenDialog = () => {
    setOpenConfirmDialog(true);
  };

  const handleCloseDialog = () => {
    setOpenConfirmDialog(false);
  };

  const handleConfirmDelete = () => {
    onDelete(note.id);
    handleCloseDialog();
  };

  return (
    <>
      <Card sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
        <CardHeader
          title={note.client_name}
          subheader={`Date: ${note.session_date}`}
          action={
            <IconButton aria-label="delete" onClick={handleOpenDialog}>
              <DeleteIcon />
            </IconButton>
          }
        />
        <CardContent sx={{ flexGrow: 1 }}>
          <Typography variant="body2" color="text.secondary" gutterBottom>
            <strong>Duration:</strong> {note.duration} min
          </Typography>
          <Typography variant="body2">
            {truncatedContent || "No content"}
          </Typography>
        </CardContent>
      </Card>
      <Dialog
        open={openConfirmDialog}
        onClose={handleCloseDialog}
        aria-labelledby="alert-dialog-title" 
        aria-describedby="alert-dialog-description"
      >
        <DialogTitle id="alert-dialog-title">
          {"Confirm deletion?"}
        </DialogTitle>
        <DialogContent>
          <DialogContentText id="alert-dialog-description">
            Are you sure you want to delete this note? (Can't be undone)
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleCloseDialog}>Cancel</Button>
          <Button onClick={handleConfirmDelete} color="error" autoFocus>
            Delete
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
};

const NoteForm: FC<NoteFormProps> = ({ open, onSave, onCancel }) => {
  const [clientName, setClientName] = useState<string>('');
  const [sessionDate, setSessionDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [duration, setDuration] = useState<string>('');
  const [noteContent, setNoteContent] = useState<string>('');


  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!clientName || !sessionDate || !duration || !noteContent) {
      alert('Please fill all the fields.');
      return;
    }
    onSave({
      client_name: clientName,
      session_date: sessionDate,
      duration: parseInt(duration, 10),
      note: noteContent
    });
  };

  return (
    <Dialog open={open} onClose={onCancel} PaperProps={{ component: 'form', onSubmit: handleSubmit }}>
      <DialogTitle>Create new note</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          <TextField
            label="Client Name"
            variant="outlined"
            value={clientName}
            onChange={(e: ChangeEvent<HTMLInputElement>) => setClientName(e.target.value)}
            required
            fullWidth
          />
          <TextField
            label="Date"
            type="date"
            variant="outlined"
            value={sessionDate}
            onChange={(e: ChangeEvent<HTMLInputElement>) => setSessionDate(e.target.value)}
            InputLabelProps={{ shrink: true }}
            required
            fullWidth
          />
          <TextField
            label="Duration (minutes)"
            type="number"
            variant="outlined"
            value={duration}
            onChange={(e: ChangeEvent<HTMLInputElement>) => setDuration(e.target.value)}
            inputProps={{ min: "1" }}
            required
            fullWidth
          />
          <TextField
            label={`Notes (${noteContent.length} / 500)`}
            variant="outlined"
            multiline
            rows={10}
            value={noteContent}
            onChange={(e: ChangeEvent<HTMLTextAreaElement>) => setNoteContent(e.target.value)}
            inputProps={{ maxLength: 500 }}
            required
            fullWidth
          />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onCancel}>Cancel</Button>
        <Button type="submit" variant="contained">Save</Button>
      </DialogActions>
    </Dialog>
  );
};

export default App;