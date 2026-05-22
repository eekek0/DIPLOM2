import { Button, Card, FileInput, Group, Image, Modal, SimpleGrid, Stack, Text, Title } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { apiClient, resolveAssetUrl } from '../api/apiClient';
import { useAuth } from '../auth/AuthContext';
import { EmptyState, ErrorState, LoadingState } from '../components/PageState';
import { getAlbum } from '../features/albums/api';

export function AlbumDetailsPage() {
  const { isAuthenticated, userId, hasAnyRole } = useAuth();
  const isManager = hasAnyRole('VolunteerLeader', 'Administrator');
  const canUploadToAlbum = isAuthenticated;
  const { id = '' } = useParams();
  const queryClient = useQueryClient();
  const [selectedMedia, setSelectedMedia] = useState<{ src: string; name: string } | null>(null);
  const [files, setFiles] = useState<File[]>([]);
  const query = useQuery({ queryKey: ['album', id], queryFn: () => getAlbum(id), enabled: Boolean(id) });

  const uploadMutation = useMutation({
    mutationFn: async () => {
      if (!files.length) return;
      const form = new FormData();
      files.forEach((file) => form.append('files', file));
      await apiClient.post(`/api/v1/albums/${id}/media`, form, { headers: { 'Content-Type': 'multipart/form-data' } });
    },
    onSuccess: () => {
      notifications.show({ color: 'green', message: `Загружено файлов: ${files.length}` });
      queryClient.invalidateQueries({ queryKey: ['album', id] });
      setFiles([]);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (mediaId: string) => {
      await apiClient.delete(`/api/v1/albums/${id}/media/${mediaId}`);
    },
    onSuccess: () => {
      notifications.show({ color: 'green', message: 'Медиа удалено' });
      queryClient.invalidateQueries({ queryKey: ['album', id] });
    },
  });

  if (query.isLoading) return <LoadingState />;
  if (query.isError) return <ErrorState message="Не удалось загрузить альбом" />;
  if (!query.data) return <EmptyState title="Альбом не найден" />;

  return (
    <Stack>
      <Title order={2}>Альбом мероприятия</Title>
      {canUploadToAlbum && (
        <Card withBorder>
          <Group align="flex-end">
            <FileInput
              multiple
              value={files}
              onChange={(value) => setFiles(value ?? [])}
              placeholder="Выберите фото/видео"
              label="Загрузка медиа"
            />
            <Button loading={uploadMutation.isPending} onClick={() => uploadMutation.mutate()} disabled={!files.length}>Загрузить</Button>
          </Group>
        </Card>
      )}
      {query.data.media?.length ? (
        <SimpleGrid cols={{ base: 2, sm: 3, md: 4, lg: 5, xl: 6 }} spacing="sm">
          {query.data.media.map((m: any) => {
            const src = resolveAssetUrl(m.objectKey);
            const thumb = resolveAssetUrl(m.thumbnailObjectKey) ?? src;
            const isVideo = String(m.mimeType ?? '').includes('video');
            return (
              <Card key={m.id} withBorder p="xs">
                {isVideo ? (
                  <video
                    controls
                    src={src}
                    style={{
                      width: '100%',
                      height: 96,
                      objectFit: 'contain',
                      background: '#E9ECEF',
                      borderRadius: 8,
                      marginBottom: 8,
                    }}
                  />
                ) : (
                  <Card
                    withBorder
                    p={4}
                    mb="sm"
                    style={{ height: 96, background: '#E9ECEF', cursor: 'pointer' }}
                    onClick={() => src && setSelectedMedia({ src, name: m.fileName })}
                  >
                    <Image
                      src={thumb}
                      h="100%"
                      fit="contain"
                      radius="sm"
                      fallbackSrc="https://placehold.co/640x360?text=Фото"
                    />
                  </Card>
                )}
                <Text fw={600} size="sm" lineClamp={1}>{m.fileName}</Text>
                <Text size="xs" c="dimmed">{isVideo ? 'Видео' : 'Фото'} · {(m.fileSize / 1024 / 1024).toFixed(1)} MB</Text>
                {(isManager || userId === m.uploadedById) && (
                  <Button
                    mt="xs"
                    size="xs"
                    variant="light"
                    color="red"
                    loading={deleteMutation.isPending}
                    onClick={() => deleteMutation.mutate(m.id)}
                  >
                    Удалить
                  </Button>
                )}
              </Card>
            );
          })}
        </SimpleGrid>
      ) : <EmptyState title="В альбоме пока нет медиа" />}

      <Modal opened={Boolean(selectedMedia)} onClose={() => setSelectedMedia(null)} size="xl" title={selectedMedia?.name}>
        {selectedMedia && (
          <Image src={selectedMedia.src} radius="md" fallbackSrc="https://placehold.co/960x540?text=Изображение" />
        )}
      </Modal>
    </Stack>
  );
}
