import {
  Badge,
  Button,
  Card,
  Checkbox,
  Group,
  Image,
  List,
  Modal,
  Stack,
  Text,
  Textarea,
  Title,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { apiClient, resolveAssetUrl } from '../api/apiClient';
import { useAuth } from '../auth/AuthContext';
import { EmptyState, ErrorState, LoadingState } from '../components/PageState';
import { VolunteerNameWithStars } from '../components/VolunteerActivityStars';
import {
  closeEvent,
  getEvent,
  getEventAlbumId,
  getEventParticipants,
  getMyEventParticipation,
  removeEventParticipant,
  requestEventWithdrawal,
} from '../features/events/api';
import {
  eventDirectionTitle,
  formatEventDirection,
  formatEventScope,
  formatEventStatus,
  formatRewardLabel,
  parseRewards,
} from '../utils/labels';

type CommentItem = { id: string; text: string; userId: string; createdAt: string };

function getApiErrorMessage(error: unknown, fallback: string) {
  if (!axios.isAxiosError(error)) return fallback;
  const data = error.response?.data;
  if (typeof data === 'string' && data.trim()) return data;
  if (data && typeof data === 'object') {
    const record = data as Record<string, unknown>;
    if (typeof record.message === 'string' && record.message.trim()) return record.message;
    if (typeof record.title === 'string' && record.title.trim()) return record.title;
  }
  return fallback;
}

export function EventDetailsPage() {
  const { isAuthenticated, hasAnyRole, userId } = useAuth();
  const canParticipate = isAuthenticated && hasAnyRole('Volunteer');
  const canManage = hasAnyRole('VolunteerLeader', 'Administrator');
  const { id = '' } = useParams();
  const queryClient = useQueryClient();
  const [joinOpen, setJoinOpen] = useState(false);
  const [closeOpen, setCloseOpen] = useState(false);
  const [selectedRequirements, setSelectedRequirements] = useState<string[]>([]);
  const [commentText, setCommentText] = useState('');
  const [attendance, setAttendance] = useState<Record<string, boolean>>({});

  const eventQuery = useQuery({ queryKey: ['event', id], queryFn: () => getEvent(id), enabled: Boolean(id) });
  const albumQuery = useQuery({ queryKey: ['event-album', id], queryFn: () => getEventAlbumId(id), enabled: Boolean(id) });
  const commentsQuery = useQuery({
    queryKey: ['event-comments', id],
    queryFn: async () => {
      const { data } = await apiClient.get(`/api/v1/events/${id}/comments`);
      return data as CommentItem[];
    },
    enabled: Boolean(id),
  });
  const [closeParticipants, setCloseParticipants] = useState<Array<{ userId: string; fullName?: string; activityStars?: number }>>([]);

  const participantsQuery = useQuery({
    queryKey: ['event-participants', id],
    queryFn: () => getEventParticipants(id),
    enabled: Boolean(id),
  });

  const myParticipationQuery = useQuery({
    queryKey: ['event-my-participation', id, userId],
    queryFn: () => getMyEventParticipation(id),
    enabled: canParticipate && Boolean(id) && Boolean(userId),
    staleTime: 0,
  });

  const joinMutation = useMutation({
    mutationFn: async (requirementIds: string[]) => apiClient.post(`/api/v1/events/${id}/participation`, requirementIds),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['event', id] }),
        queryClient.invalidateQueries({ queryKey: ['event-participants', id] }),
        queryClient.invalidateQueries({ queryKey: ['event-my-participation', id] }),
        queryClient.invalidateQueries({ queryKey: ['me-participations'] }),
        queryClient.invalidateQueries({ queryKey: ['notifications-unread'] }),
      ]);
      notifications.show({ color: 'green', message: 'Вы записаны на мероприятие' });
      setJoinOpen(false);
      setSelectedRequirements([]);
    },
    onError: (error) =>
      notifications.show({
        color: 'red',
        message: getApiErrorMessage(error, 'Не удалось записаться'),
      }),
  });

  const cancelMutation = useMutation({
    mutationFn: async () => apiClient.delete(`/api/v1/events/${id}/participation`),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['event', id] }),
        queryClient.invalidateQueries({ queryKey: ['event-participants', id] }),
        queryClient.invalidateQueries({ queryKey: ['event-my-participation', id] }),
        queryClient.invalidateQueries({ queryKey: ['me-participations'] }),
      ]);
      notifications.show({ color: 'green', message: 'Участие отменено' });
    },
    onError: (error) =>
      notifications.show({
        color: 'red',
        message: getApiErrorMessage(error, 'Не удалось отменить участие'),
      }),
  });

  const commentMutation = useMutation({
    mutationFn: async () => apiClient.post(`/api/v1/events/${id}/comments`, JSON.stringify(commentText), {
      headers: { 'Content-Type': 'application/json' },
    }),
    onSuccess: async () => {
      setCommentText('');
      await queryClient.invalidateQueries({ queryKey: ['event-comments', id] });
    },
  });

  const deleteCommentMutation = useMutation({
    mutationFn: async (commentId: string) => apiClient.delete(`/api/v1/events/${id}/comments/${commentId}`),
    onSuccess: async () => queryClient.invalidateQueries({ queryKey: ['event-comments', id] }),
  });

  const requestWithdrawalMutation = useMutation({
    mutationFn: () => requestEventWithdrawal(id),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['event-participants', id] }),
        queryClient.invalidateQueries({ queryKey: ['event-my-participation', id] }),
        queryClient.invalidateQueries({ queryKey: ['notifications-unread'] }),
      ]);
      notifications.show({ color: 'green', message: 'Запрос на выписку отправлен руководителю' });
    },
    onError: (error) =>
      notifications.show({
        color: 'red',
        message: getApiErrorMessage(error, 'Не удалось отправить запрос'),
      }),
  });

  const removeParticipantMutation = useMutation({
    mutationFn: (participantUserId: string) => removeEventParticipant(id, participantUserId),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['event', id] }),
        queryClient.invalidateQueries({ queryKey: ['event-participants', id] }),
      ]);
      notifications.show({ color: 'green', message: 'Участник снят с мероприятия' });
    },
    onError: (error) =>
      notifications.show({
        color: 'red',
        message: getApiErrorMessage(error, 'Не удалось снять участника'),
      }),
  });

  const closeMutation = useMutation({
    mutationFn: async () => closeEvent(id, attendance),
    onSuccess: async () => {
      notifications.show({ color: 'green', message: 'Мероприятие закрыто' });
      setCloseOpen(false);
      await queryClient.invalidateQueries({ queryKey: ['event', id] });
    },
    onError: () => notifications.show({ color: 'red', message: 'Не удалось закрыть мероприятие' }),
  });

  if (eventQuery.isLoading) return <LoadingState />;
  if (eventQuery.isError) return <ErrorState message="Не удалось загрузить карточку мероприятия" />;
  if (!eventQuery.data) return <EmptyState title="Мероприятие не найдено" />;

  const event = eventQuery.data;
  const hasActiveParticipation = myParticipationQuery.data?.isParticipating ?? false;
  const canCancelParticipation = myParticipationQuery.data?.canCancel ?? false;
  const cancelBlockedReason = myParticipationQuery.data?.cancelBlockedReason;
  const canRequestWithdrawal = myParticipationQuery.data?.canRequestWithdrawal ?? false;
  const withdrawalRequested = myParticipationQuery.data?.withdrawalRequested ?? false;
  const registeredParticipants = participantsQuery.data ?? [];
  const showCancelButton = hasActiveParticipation && canCancelParticipation;
  const showRequestWithdrawalButton = hasActiveParticipation && !canCancelParticipation && canRequestWithdrawal;
  const rewards = parseRewards(event.rewards);
  const requirements = event.requirements ?? [];
  const statusLabel = formatEventStatus(event.status);
  const isClosed = statusLabel === 'Завершено' || String(event.status) === '4';

  const openCloseModal = async () => {
    try {
      const rows = await getEventParticipants(id);
      setCloseParticipants(rows);
      const initial: Record<string, boolean> = {};
      rows.forEach((p) => {
        initial[p.userId] = true;
      });
      setAttendance(initial);
      setCloseOpen(true);
    } catch {
      notifications.show({ color: 'red', message: 'Не удалось загрузить участников' });
    }
  };

  return (
    <Stack>
      <Group justify="space-between" wrap="wrap">
        <Title order={2}>{event.title}</Title>
        <Group gap="sm">
          {event.direction != null && event.direction !== '' && (
            <Badge size="lg" variant="light" color="violet" title={eventDirectionTitle(event.direction)}>
              {formatEventDirection(event.direction)}
            </Badge>
          )}
          {event.scope != null && event.scope !== '' && (
            <Badge size="lg" variant="outline">{formatEventScope(event.scope)}</Badge>
          )}
          <Badge size="lg">{statusLabel}</Badge>
        </Group>
      </Group>

      <Card withBorder>
        <Image
          src={resolveAssetUrl(event.coverImageObjectKey)}
          h={260}
          radius="md"
          mb="sm"
          fallbackSrc="https://placehold.co/960x540?text=Мероприятие"
        />
        <Text>{event.description}</Text>
        <Text mt="sm">Локация: {event.location}</Text>
        <Text>Начало: {new Date(event.startDateTime).toLocaleString()}</Text>
        <Text>Длительность: {event.estimatedDurationMinutes} мин.</Text>
        {event.actualEndDateTime && <Text>Завершено: {new Date(event.actualEndDateTime).toLocaleString()}</Text>}
        {event.leaderName && <Text mt="xs">Руководитель: {event.leaderName}</Text>}

        {requirements.length > 0 && (
          <>
            <Text fw={600} mt="md">Требования и ресурсы</Text>
            <List spacing="xs" size="sm" mt="xs">
              {requirements.map((req) => (
                <List.Item key={req.id}>
                  {req.name}: занято {req.currentTaken} из {req.requiredQuantity}
                </List.Item>
              ))}
            </List>
          </>
        )}

        {rewards.length > 0 && (
          <>
            <Text fw={600} mt="md">Бонусы за участие</Text>
            <Group mt="xs">
              {rewards.map((reward) => (
                <Badge key={reward} variant="light">{formatRewardLabel(reward)}</Badge>
              ))}
            </Group>
          </>
        )}

        <Stack gap="sm" mt="md">
          <Group>
            {albumQuery.data && (
              <Button component={Link} to={`/albums/${albumQuery.data}`} variant="light">
                Альбом мероприятия
              </Button>
            )}
            {canManage && !isClosed && (
              <Button variant="outline" onClick={openCloseModal}>
                Закрыть мероприятие
              </Button>
            )}
          </Group>
          {canParticipate && (
            <Stack gap="xs">
              {!hasActiveParticipation && (
                <Button
                  loading={joinMutation.isPending || myParticipationQuery.isLoading}
                  onClick={() => {
                    if (requirements.length > 0) {
                      setSelectedRequirements([]);
                      setJoinOpen(true);
                    } else {
                      joinMutation.mutate([]);
                    }
                  }}
                  disabled={isClosed}
                >
                  Записаться на мероприятие
                </Button>
              )}
              {showCancelButton && (
                <Button
                  variant="light"
                  color="red"
                  loading={cancelMutation.isPending}
                  onClick={() => cancelMutation.mutate()}
                >
                  Отменить участие
                </Button>
              )}
              {showRequestWithdrawalButton && (
                <>
                  <Text size="xs" c="dimmed">
                    {cancelBlockedReason}
                  </Text>
                  <Button
                    variant="outline"
                    color="orange"
                    loading={requestWithdrawalMutation.isPending}
                    onClick={() => requestWithdrawalMutation.mutate()}
                  >
                    Сообщить руководителю о желании выписаться
                  </Button>
                </>
              )}
              {hasActiveParticipation && withdrawalRequested && !canCancelParticipation && (
                <Text size="sm" c="orange">
                  Запрос на выписку отправлен. Ожидайте решения руководителя.
                </Text>
              )}
            </Stack>
          )}
        </Stack>
      </Card>

      <Card withBorder>
        <Text fw={600} mb="sm">
          Записавшиеся ({registeredParticipants.length})
        </Text>
        {participantsQuery.isLoading ? (
          <Text size="sm" c="dimmed">Загрузка списка…</Text>
        ) : registeredParticipants.length > 0 ? (
          <Stack gap="sm">
            {registeredParticipants.map((p) => (
              <Card key={p.userId} withBorder p="sm">
                <Group justify="space-between" align="flex-start" wrap="nowrap">
                  <Stack gap={4} style={{ flex: 1 }}>
                    <Group gap="xs" wrap="wrap">
                      <VolunteerNameWithStars
                        name={p.fullName ?? 'Участник'}
                        stars={p.activityStars ?? 0}
                        nameSize="sm"
                        fw={500}
                      />
                      {p.withdrawalRequestedAt && (
                        <Badge size="sm" color="orange" variant="light">
                          Запросил выписку
                        </Badge>
                      )}
                    </Group>
                    {p.selectedRequirements && p.selectedRequirements.length > 0 ? (
                      <Group gap={6}>
                        {p.selectedRequirements.map((req) => (
                          <Badge key={req.id} size="sm" variant="light">
                            {req.name}
                          </Badge>
                        ))}
                      </Group>
                    ) : (
                      <Text size="xs" c="dimmed">
                        Без выбранных требований
                      </Text>
                    )}
                  </Stack>
                  {canManage && !isClosed && (
                    <Button
                      size="xs"
                      variant="subtle"
                      color="red"
                      loading={removeParticipantMutation.isPending}
                      onClick={() => removeParticipantMutation.mutate(p.userId)}
                    >
                      Снять
                    </Button>
                  )}
                </Group>
              </Card>
            ))}
          </Stack>
        ) : (
          <Text size="sm" c="dimmed">Пока никто не записался</Text>
        )}
      </Card>

      <Card withBorder>
        <Text fw={600} mb="sm">Комментарии</Text>
        {isAuthenticated && (
          <Group align="flex-end" mb="md">
            <Textarea
              placeholder="Написать комментарий"
              value={commentText}
              onChange={(e) => setCommentText(e.currentTarget.value)}
              style={{ flex: 1 }}
            />
            <Button loading={commentMutation.isPending} disabled={!commentText.trim()} onClick={() => commentMutation.mutate()}>
              Отправить
            </Button>
          </Group>
        )}
        {commentsQuery.data?.length ? (
          <Stack gap="sm">
            {commentsQuery.data.map((c) => (
              <Card key={c.id} withBorder p="sm">
                <Text size="sm">{c.text}</Text>
                <Group justify="space-between" mt="xs">
                  <Text size="xs" c="dimmed">{new Date(c.createdAt).toLocaleString()}</Text>
                  {(userId === c.userId || canManage) && (
                    <Button size="xs" variant="subtle" color="red" loading={deleteCommentMutation.isPending} onClick={() => deleteCommentMutation.mutate(c.id)}>
                      Удалить
                    </Button>
                  )}
                </Group>
              </Card>
            ))}
          </Stack>
        ) : (
          <Text c="dimmed" size="sm">Комментариев пока нет</Text>
        )}
      </Card>

      <Modal
        opened={joinOpen}
        onClose={() => {
          setJoinOpen(false);
          setSelectedRequirements([]);
        }}
        title="Запись на мероприятие"
      >
        <Stack>
          <Text size="sm">
            При желании отметьте, чем готовы помочь. Требования не обязательны — можно записаться без выбора.
          </Text>
          <Group justify="space-between">
            <Text size="xs" c="dimmed">Можно выбрать несколько пунктов</Text>
            <Button
              variant="subtle"
              size="xs"
              onClick={() =>
                setSelectedRequirements(
                  requirements
                    .filter((req) => req.currentTaken < req.requiredQuantity)
                    .map((req) => String(req.id))
                )
              }
            >
              Выбрать все доступные
            </Button>
          </Group>
          <Checkbox.Group value={selectedRequirements} onChange={setSelectedRequirements}>
            <Stack gap="xs">
              {requirements.map((req) => {
                const reqId = String(req.id);
                const disabled = req.currentTaken >= req.requiredQuantity;
                return (
                  <Checkbox
                    key={reqId}
                    value={reqId}
                    label={`${req.name} (${req.currentTaken}/${req.requiredQuantity})`}
                    disabled={disabled}
                  />
                );
              })}
            </Stack>
          </Checkbox.Group>
          <Group grow>
            <Button loading={joinMutation.isPending} onClick={() => joinMutation.mutate(selectedRequirements)}>
              {selectedRequirements.length > 0 ? 'Записаться с выбранными' : 'Записаться без требований'}
            </Button>
          </Group>
        </Stack>
      </Modal>

      <Modal opened={closeOpen} onClose={() => setCloseOpen(false)} title="Закрытие мероприятия" size="md">
        <Stack>
          <Text size="sm">Отметьте участников, которые присутствовали:</Text>
          {closeParticipants.map((p) => (
            <Checkbox
              key={p.userId}
              label={<VolunteerNameWithStars name={p.fullName ?? 'Участник'} stars={p.activityStars ?? 0} fw={500} />}
              checked={attendance[p.userId] ?? true}
              onChange={() =>
                setAttendance((prev) => ({
                  ...prev,
                  [p.userId]: !(prev[p.userId] ?? true),
                }))
              }
            />
          ))}
          {!closeParticipants.length && <Text c="dimmed">Нет активных участников</Text>}
          <Button loading={closeMutation.isPending} onClick={() => closeMutation.mutate()}>
            Сохранить и закрыть
          </Button>
        </Stack>
      </Modal>
    </Stack>
  );
}
